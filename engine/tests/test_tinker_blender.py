"""The Tinker blender's loop, against a fake Tinker service. No network, no cost."""

import asyncio
from types import SimpleNamespace
from typing import Any

import pytest

from smoothie.blenders.tinker import BlendEvent, TinkerBlender
from smoothie.pairs import Pair


async def _done(value: Any = None) -> Any:
    return value


class FakeTraining:
    def __init__(self) -> None:
        self.batches: list[int] = []
        self.lrs: list[float] = []

    def forward_backward(self, batch: list[Any], loss_fn: str):
        assert loss_fn == "cross_entropy"
        self.batches.append(len(batch))
        return _done(SimpleNamespace(nll=2.0 / len(self.batches)))

    def optim_step(self, params: Any):
        self.lrs.append(params.learning_rate)
        return _done()

    def save_weights_for_sampler(self, name: str):
        return _done(SimpleNamespace(path=f"tinker://fake/{name}"))


class FakeSampler:
    def __init__(self) -> None:
        self.prompts: list[Any] = []
        self.limits: list[int] = []

    async def sample(self, prompt: Any, num_samples: int, sampling_params: Any):
        self.prompts.append(prompt)
        self.limits.append(sampling_params.max_tokens)
        return SimpleNamespace(sequences=[SimpleNamespace(tokens=[i]) for i in range(num_samples)])


class FakeService:
    def __init__(self) -> None:
        self.training = FakeTraining()
        self.sampler = FakeSampler()
        self.sampler_args: dict[str, Any] = {}

    async def create_lora_training_client(self, base_model: str, rank: int):
        assert rank == 32
        return self.training

    async def create_sampling_client(self, **kw: Any):
        self.sampler_args = kw
        return self.sampler


class FakeRenderer:
    def build_supervised_example(self, messages, **kw):
        return messages, [1.0]

    def build_generation_prompt(self, messages, **kw):
        return messages

    def get_stop_sequences(self):
        return []

    def parse_response(self, tokens):
        return tokens, True


def blender(svc: FakeService, **kw: Any) -> TinkerBlender:
    kw.setdefault("text", lambda _r, tokens: f"draft {tokens[0]}")
    return TinkerBlender(
        service_factory=lambda: svc,
        renderer_factory=lambda _: FakeRenderer(),
        datum_builder=lambda _r, mode, prompt, target: (mode, prompt, target),
        nll=lambda out, _b: out.nll,
        **kw,
    )


def pairs(n: int, held_out_every: int = 0) -> list[Pair]:
    return [
        Pair(
            id=f"p{i}",
            source="base",
            mode="spark",
            label="Base",
            prompt=f"Spark: idea {i}",
            target=f"text {i}",
            held_out=bool(held_out_every) and i % held_out_every == 0,
        )
        for i in range(n)
    ]


async def test_train_runs_every_step_and_decays_lr():
    svc = FakeService()
    events: list[BlendEvent] = []
    path = await blender(svc).train(pairs(40), events.append, asyncio.Event(), "run1")

    assert path == "tinker://fake/run1-sft"
    assert svc.training.batches == [16, 16, 8] * 3
    assert svc.training.lrs == pytest.approx([9e-5] * 3 + [6e-5] * 3 + [3e-5] * 3)
    phases = [e.phase for e in events]
    assert phases[0] == "packing" and phases[-2:] == ["pouring", "done"]
    steps = [e.step for e in events if e.phase == "training"]
    assert steps == list(range(1, 10))
    assert events[-1].model_path == path
    assert events[-1].loss is not None and events[-1].loss < 2.0


async def test_held_out_pairs_are_not_trained_on():
    svc = FakeService()
    b = blender(svc)
    await b.train(pairs(40, held_out_every=4), lambda _: None, asyncio.Event(), "r")
    assert sum(svc.training.batches) == 30 * 3
    assert b.plan(30).total_steps == 6


async def test_stop_ends_early_without_saving():
    svc = FakeService()
    stop = asyncio.Event()
    events: list[BlendEvent] = []

    def on_event(e: BlendEvent) -> None:
        events.append(e)
        if e.step == 2:
            stop.set()

    assert await blender(svc).train(pairs(40), on_event, stop, "r") is None
    assert events[-1].phase == "stopped"
    assert len(svc.training.batches) == 2


async def test_sample_uses_trained_or_base_model():
    svc = FakeService()
    b = blender(svc)
    out = await b.sample("tinker://fake/x", "chat", "Person 1: hi", n=2)
    assert out == ["draft 0", "draft 1"]
    assert svc.sampler_args == {"model_path": "tinker://fake/x"}
    await b.sample(None, "spark", "Spark: hi")
    assert svc.sampler_args == {"base_model": "thinkingmachines/Inkling-2-Mini"}
    assert svc.sampler.prompts[0][0]["role"] == "system"


async def test_sample_retries_replies_cut_off_mid_thought():
    svc = FakeService()
    calls = iter([None, "draft b", "draft c"])  # first sample stopped mid-thought
    b = blender(svc, text=lambda _r, _t: next(calls))
    assert await b.sample(None, "chat", "Person 1: hi", n=2) == ["draft c", "draft b"]
    assert svc.sampler.limits == [400, 1600]


async def test_sample_never_returns_raw_tokens():
    import pytest

    from smoothie.blenders.tinker import IncompleteReply

    b = blender(FakeService(), text=lambda _r, _t: None)
    with pytest.raises(IncompleteReply):
        await b.sample(None, "chat", "Person 1: hi")


def test_explain_auth_error():
    import httpx
    import tinker

    from smoothie.blenders.tinker import explain

    req = httpx.Request("GET", "https://example.test")
    err = tinker.AuthenticationError("bad", response=httpx.Response(401, request=req), body=None)
    assert explain(err).startswith("Tinker didn't accept your key")
    assert explain(RuntimeError("boom")) == "boom"
