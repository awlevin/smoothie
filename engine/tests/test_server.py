"""The local API, end to end over HTTP, with an invented chat.db and a fake Tinker."""

import json
from pathlib import Path

import httpx
import pytest
from fastapi import FastAPI

from smoothie.blenders.tinker import TinkerBlender
from smoothie.pairs import Pair
from smoothie.recipe import Pantry
from smoothie.server.app import Deps, create_app
from smoothie.store import Store
from tests.fake_messages import make_db
from tests.test_tinker_blender import FakeService, blender

TOKEN = "t0ken"
PORT = 5999
BASE = [
    Pair(f"b{i}", "base", "spark", "Base", f"Spark: idea {i}", f"text {i}", held_out=i == 0)
    for i in range(20)
]


@pytest.fixture
def setup(tmp_path: Path):
    svc = FakeService()
    vault: dict[str, str] = {}
    deps = Deps(
        store=Store(tmp_path),
        pantry=Pantry(make_db(tmp_path / "chat.db"), load_seed=lambda: BASE),
        make_blender=lambda: blender(svc),
        get_key=vault.get,
        key_source=lambda k: "keychain" if k in vault else None,
        put_key=vault.__setitem__,
        delete_key=lambda k: vault.pop(k, None),
    )
    return create_app(TOKEN, PORT, deps), svc, vault


def client(app: FastAPI, token: str | None = TOKEN, host: str = f"127.0.0.1:{PORT}"):
    headers = {"host": host}
    if token:
        headers["authorization"] = f"Bearer {token}"
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test", headers=headers
    )


async def test_token_and_host_are_required(setup):
    app, _, _ = setup
    async with client(app, token=None) as c:
        assert (await c.get("/api/status")).status_code == 401
    async with client(app, token="wrong") as c:
        assert (await c.get("/api/status")).status_code == 401
    async with client(app, host="evil.example:5999") as c:
        assert (await c.get("/api/status")).status_code == 403


async def test_status_chats_and_pairs(setup):
    app, _, _ = setup
    async with client(app) as c:
        status = (await c.get("/api/status")).json()
        assert status == {
            "messagesOk": True,
            "messagesError": None,
            "tinkerKey": False,
            "tinkerKeyFrom": None,
            "blendReady": False,
            "running": False,
        }
        chats = (await c.get("/api/chats")).json()
        assert [(x["name"], x["handle"], x["pairs"]) for x in chats] == [
            ("(555) 000-0003", "(555) 000-0003", 2),
            ("Trivia night", None, 1),
        ]
        base = (await c.get("/api/base")).json()
        assert base["pairs"] == 19 and base["license"] == "MIT"

        trivia = chats[1]["id"]
        pairs = (await c.post("/api/pairs", json={"chatIds": [trivia], "useBase": False})).json()
        (p,) = pairs
        assert p["kind"] == "chat"
        assert p["context"][0] == {"from": "Person 1", "text": "who's in for thursday trivia"}

        plan = (
            await c.post(
                "/api/blend/plan", json={"chatIds": [trivia], "useBase": True, "removed": ["b1"]}
            )
        ).json()
        assert plan["pairs"] == 19  # 18 base + 1 chat
        assert plan["totalSteps"] == 6


async def test_blend_needs_a_key(setup):
    app, _, _ = setup
    async with client(app) as c:
        r = await c.post("/api/blend", json={"useBase": True})
        assert r.status_code == 400


async def test_blend_streams_events_then_replies(setup, tmp_path: Path):
    app, svc, _ = setup
    async with client(app) as c:
        bad = await c.put("/api/keys/tinker", json={"key": "sk-not-tinker-123"})
        assert bad.status_code == 422
        assert (await c.put("/api/keys/tinker", json={"key": "tml-test-123456"})).status_code == 204
        assert (
            await c.post("/api/reply", json={"model": "smoothie", "mode": "chat", "prompt": "hi"})
        ).status_code == 409

        r = await c.post("/api/blend", json={"useBase": True})
        assert r.status_code == 200
        blend_id = r.json()["id"]

        events = []
        async with c.stream("GET", "/api/blend/events") as s:
            async for line in s.aiter_lines():
                if line.startswith("data: "):
                    events.append(json.loads(line[6:]))
        assert events[0]["phase"] == "packing"
        assert events[-1]["phase"] == "done"
        assert events[-1]["modelPath"] == f"tinker://fake/smoothie-{blend_id}-sft"
        assert sum(svc.training.batches) == 19 * 3

        saved = (tmp_path / "runs" / blend_id / "pairs.jsonl").read_text().splitlines()
        assert len(saved) == 20  # held-out pairs are kept locally for the taste test

        status = (await c.get("/api/status")).json()
        assert status["blendReady"] and status["tinkerKey"]
        r = await c.post("/api/reply", json={"model": "smoothie", "mode": "chat", "prompt": "hi"})
        assert r.json() == {"text": "draft 0"}
        assert svc.sampler_args == {"model_path": events[-1]["modelPath"]}


async def test_failed_blend_reports_error(setup, tmp_path: Path):
    app, svc, vault = setup
    vault["tinker"] = "tml-test-123456"

    def boom(*_a, **_k):
        raise RuntimeError("Tinker said no")

    svc.training.forward_backward = boom  # type: ignore[method-assign]
    async with client(app) as c:
        await c.post("/api/blend", json={"useBase": True})
        async with c.stream("GET", "/api/blend/events") as s:
            lines = [ln async for ln in s.aiter_lines() if ln.startswith("data: ")]
        last = json.loads(lines[-1][6:])
        assert last["phase"] == "failed" and last["error"] == "Tinker said no"
        assert Store(tmp_path).latest_ready() is None


def test_store_marks_interrupted_blends(tmp_path: Path):
    s = Store(tmp_path)
    s.create_blend("x1", BASE, {})
    Store(tmp_path).mark_interrupted()
    row = s._db.execute("SELECT status FROM blends WHERE id = 'x1'").fetchone()
    assert row["status"] == "failed"


def test_unused_blender_type_is_real():
    assert TinkerBlender().plan(32).total_steps == 6
