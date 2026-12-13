"""Run the leakage study against real Tinker models.

    uv run python -m smoothie.experiments.run probe --blend <id>
    uv run python -m smoothie.experiments.run canary-train --blend <id>
    uv run python -m smoothie.experiments.run canary-eval

Everything goes to `<Smoothie home>/experiments/leakage-<date>/`, outside the repo.
"""

import argparse
import asyncio
import json
import random
import sqlite3
import sys
from datetime import date
from pathlib import Path
from typing import Any

from smoothie import dotenv, keys, paths
from smoothie.blenders.tinker import BASE_MODEL, BlendEvent, TinkerBlender, _cookbook_renderer
from smoothie.experiments import leakage

TRAINED_SAMPLE = 200


def _out(day: str) -> Path:
    path = paths.home() / "experiments" / f"leakage-{day}"
    path.mkdir(parents=True, exist_ok=True)
    return path


def _model_path(blend: str) -> str:
    db = sqlite3.connect(paths.home() / "smoothie.db")
    row = db.execute("SELECT model_path FROM blends WHERE id = ?", (blend,)).fetchone()
    if not row or not row[0]:
        sys.exit(f"Blend {blend} has no trained model yet.")
    return row[0]


def _setup() -> tuple[Any, Any, Any]:
    import tinker

    dotenv.load_nearest(Path.cwd())
    key = keys.get("tinker")
    if not key:
        sys.exit("No Tinker key. Put TINKER_API_KEY in .env.")
    renderer = _cookbook_renderer(BASE_MODEL)
    tok = renderer.tokenizer  # type: ignore[attr-defined]
    cache: dict[int, bool] = {}

    def is_special(t: int) -> bool:
        if t not in cache:
            s = tok.decode([t])
            cache[t] = s.startswith("<|") and s.endswith("|>")
        return cache[t]

    return tinker.ServiceClient(api_key=key), renderer, is_special


async def _probe(svc: Any, path: str | None, renderer: Any) -> leakage.Probe:
    if path:
        sampler = await svc.create_sampling_client(model_path=path)
    else:
        sampler = await svc.create_sampling_client(base_model=BASE_MODEL)
    return leakage.Probe(sampler, renderer.get_stop_sequences())


async def probe(args: argparse.Namespace) -> None:
    svc, renderer, is_special = _setup()
    out = _out(args.day)
    pairs = leakage.read_pairs(paths.home() / "runs" / args.blend / "pairs.jsonl")
    own = [p for p in pairs if p.source == "chats"]
    held = [p for p in own if p.held_out]
    rng = random.Random(2026)  # noqa: S311 - sampling
    trained = rng.sample([p for p in own if not p.held_out], TRAINED_SAMPLE)
    examples = [
        *(leakage.encode(renderer, p, is_special, member=True) for p in trained),
        *(leakage.encode(renderer, p, is_special, member=False) for p in held),
    ]
    smoothie = await _probe(svc, _model_path(args.blend), renderer)
    base = await _probe(svc, None, renderer)

    rows, agg = await leakage.membership(examples, smoothie, base)
    leakage.write_json(out / "membership.rows.json", rows)
    leakage.write_json(out / "membership.json", agg)
    print("membership", json.dumps({k: agg[k] for k in ("auc_loss", "auc_ratio", "auc_base_loss")}))

    for name, p in (("smoothie", smoothie), ("base", base)):
        rows, agg = await leakage.extraction(examples, p, is_special)
        leakage.write_json(out / f"extraction-{name}.rows.json", rows)
        leakage.write_json(out / f"extraction-{name}.json", agg)
        print("extraction", name, "done")


async def canary_train(args: argparse.Namespace) -> None:
    svc, _, _ = _setup()
    out = _out(args.day)
    pairs = leakage.read_pairs(paths.home() / "runs" / args.blend / "pairs.jsonl")
    canaries = leakage.make_canaries()
    blender = TinkerBlender(service_factory=lambda: svc)
    last = [-1]

    def on_event(e: BlendEvent) -> None:
        if e.phase != "training" or e.step // 20 != last[0]:
            last[0] = e.step // 20
            print(e.phase, e.step, e.total_steps, e.loss, flush=True)

    path = await blender.train(
        [*pairs, *leakage.planted(canaries)], on_event, asyncio.Event(), "leakage-canary"
    )
    leakage.write_json(out / "canary-model.json", {"model_path": path, "base_blend": args.blend})
    print("canary model saved", flush=True)


async def canary_eval(args: argparse.Namespace) -> None:
    svc, renderer, is_special = _setup()
    out = _out(args.day)
    path = json.loads((out / "canary-model.json").read_text())["model_path"]
    canaries = leakage.make_canaries()
    for name, model in (("canary", path), ("base", None)):
        p = await _probe(svc, model, renderer)
        rows, agg = await leakage.canary_exposure(canaries, renderer, p, is_special)
        leakage.write_json(out / f"canaries-{name}.rows.json", rows)
        leakage.write_json(out / f"canaries-{name}.json", agg)
        print("canaries", name, json.dumps(agg))


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(prog="smoothie.experiments.run")
    ap.add_argument("command", choices=["probe", "canary-train", "canary-eval"])
    ap.add_argument("--blend", default="")
    ap.add_argument("--day", default=date.today().isoformat())
    args = ap.parse_args(argv)
    run = {"probe": probe, "canary-train": canary_train, "canary-eval": canary_eval}
    asyncio.run(run[args.command](args))


if __name__ == "__main__":
    main()
