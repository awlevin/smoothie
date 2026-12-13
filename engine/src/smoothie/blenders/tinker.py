"""Blend on Tinker: LoRA fine-tune Inkling-2-Mini on the user's pairs.

The loop follows Jacob Posel's `train_writer_v5.py` stage 1 (MIT): batch 16,
Adam with beta2 0.95, learning rate 9e-5 decaying per epoch to a quarter.
"""

import asyncio
import math
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from typing import Any, Literal, Protocol, cast

from smoothie.pairs import Mode, Pair
from smoothie.prompts import chat_messages

BASE_MODEL = "thinkingmachines/Inkling-2-Mini"

Phase = Literal["packing", "training", "pouring", "done", "failed", "stopped"]

_MESSAGES: dict[str, Sequence[str]] = {
    "packing": ("Packing your ingredients",),
    "training": (
        "First pass. Learning the words people reach for",
        "Second pass. Picking up the rhythm",
        "Last pass. Smoothing out the lumps",
    ),
    "pouring": ("Pouring it into a glass",),
}


def explain(error: Exception) -> str:
    """Turn a Tinker failure into one plain sentence for the UI."""
    import tinker

    if isinstance(error, tinker.AuthenticationError):
        return "Tinker didn't accept your key. Check it on the Blender screen."
    if isinstance(error, tinker.PermissionDeniedError):
        return "Your Tinker account can't use this model yet."
    if isinstance(error, tinker.RateLimitError):
        return "Tinker is busy or your account hit a limit. Try again in a few minutes."
    if isinstance(error, tinker.APIConnectionError):
        return "Can't reach Tinker. Check your internet connection."
    return str(error) or type(error).__name__


@dataclass(frozen=True)
class Plan:
    pairs: int
    epochs: int
    batch_size: int
    lora_rank: int
    learning_rate: float
    total_steps: int


@dataclass
class BlendEvent:
    phase: Phase
    step: int
    total_steps: int
    epoch: int
    epochs: int
    loss: float | None
    eta_seconds: float | None
    message: str
    model_path: str | None = None
    error: str | None = None


@dataclass
class _StepClock:
    """Moving average of recent step times, for an honest ETA."""

    window: int = 8
    times: list[float] = field(default_factory=list)

    def add(self, seconds: float) -> None:
        self.times = [*self.times, seconds][-self.window :]

    def eta(self, steps_left: int) -> float | None:
        if not self.times:
            return None
        return steps_left * (sum(self.times) / len(self.times))


class Renderer(Protocol):
    def build_supervised_example(self, messages: list[Any], **kw: Any) -> tuple[Any, Any]: ...
    def build_generation_prompt(self, messages: list[Any], **kw: Any) -> Any: ...
    def get_stop_sequences(self) -> Any: ...
    def parse_response(self, tokens: Any) -> tuple[Any, Any]: ...


def _cookbook_renderer(base_model: str) -> Renderer:
    from tinker_cookbook import model_info, renderers
    from tinker_cookbook.tokenizer_utils import get_tokenizer

    tok = get_tokenizer(base_model)
    name = model_info.get_recommended_renderer_names(base_model)[0]
    # Inkling renderers take an `effort` keyword the base class doesn't declare.
    return cast(Renderer, renderers.get_renderer(name, tok, model_name=base_model))


def _datum(renderer: Renderer, mode: Mode, prompt: str, target: str) -> Any:
    import torch
    from tinker_cookbook.supervised.common import datum_from_model_input_weights

    model_input, weights = renderer.build_supervised_example(
        chat_messages(mode, prompt, target), effort=0.0
    )
    if not isinstance(weights, torch.Tensor):
        weights = torch.tensor(weights, dtype=torch.float32)
    return datum_from_model_input_weights(model_input, weights)


def _mean_nll(output: Any, batch: Sequence[Any]) -> float | None:
    from tinker_cookbook.supervised.common import compute_mean_nll

    try:
        logprobs = [x["logprobs"] for x in output.loss_fn_outputs]
        weights = [d.loss_fn_inputs["weights"] for d in batch]
        value = compute_mean_nll(logprobs, weights)
    except (KeyError, AttributeError, TypeError):
        return None
    return None if math.isnan(value) else value


def _text(renderer: Renderer, tokens: Any) -> str | None:
    """The reply without any thinking, or None if the model stopped mid-message."""
    from tinker_cookbook import renderers

    parsed, complete = renderer.parse_response(tokens)
    return renderers.get_text_content(parsed).strip() if complete else None


_RETRY_ROOM = 4


class IncompleteReply(Exception):
    """Every sample stopped mid-message."""


class TinkerBlender:
    def __init__(
        self,
        *,
        api_key: str | None = None,
        base_model: str = BASE_MODEL,
        rank: int = 32,
        learning_rate: float = 9e-5,
        batch_size: int = 16,
        epochs: int = 3,
        seed: int = 2026,
        service_factory: Callable[[], Any] | None = None,
        renderer_factory: Callable[[str], Renderer] = _cookbook_renderer,
        datum_builder: Callable[[Renderer, Mode, str, str], Any] = _datum,
        nll: Callable[[Any, Sequence[Any]], float | None] = _mean_nll,
        text: Callable[[Renderer, Any], str | None] = _text,
    ) -> None:
        self.base_model = base_model
        self.rank = rank
        self.learning_rate = learning_rate
        self.batch_size = batch_size
        self.epochs = epochs
        self.seed = seed
        self._api_key = api_key
        self._service_factory = service_factory
        self._renderer_factory = renderer_factory
        self._datum = datum_builder
        self._nll = nll
        self._text = text
        self._renderer: Renderer | None = None
        self._service: Any = None

    def plan(self, pairs: int) -> Plan:
        return Plan(
            pairs=pairs,
            epochs=self.epochs,
            batch_size=self.batch_size,
            lora_rank=self.rank,
            learning_rate=self.learning_rate,
            total_steps=max(1, math.ceil(pairs / self.batch_size)) * self.epochs,
        )

    def _svc(self) -> Any:
        if self._service is None:
            if self._service_factory:
                self._service = self._service_factory()
            else:
                import tinker

                self._service = tinker.ServiceClient(api_key=self._api_key)
        return self._service

    def _rend(self) -> Renderer:
        if self._renderer is None:
            self._renderer = self._renderer_factory(self.base_model)
        return self._renderer

    async def train(
        self,
        pairs: Sequence[Pair],
        on_event: Callable[[BlendEvent], None],
        stop: asyncio.Event,
        run_name: str,
    ) -> str | None:
        """Train on `pairs`, reporting each step. Returns a sampler path, or None if stopped."""
        import random

        from tinker import types

        train = [p for p in pairs if not p.held_out]
        plan = self.plan(len(train))
        clock = _StepClock()

        def emit(phase: Phase, step: int, epoch: int, loss: float | None, msg: str) -> None:
            on_event(
                BlendEvent(
                    phase=phase,
                    step=step,
                    total_steps=plan.total_steps,
                    epoch=epoch,
                    epochs=plan.epochs,
                    loss=loss,
                    eta_seconds=clock.eta(plan.total_steps - step),
                    message=msg,
                )
            )

        emit("packing", 0, 1, None, _MESSAGES["packing"][0])
        renderer = await asyncio.to_thread(self._rend)
        datums = [self._datum(renderer, p.mode, p.prompt, p.target) for p in train]
        svc = self._svc()
        tc = await svc.create_lora_training_client(base_model=self.base_model, rank=self.rank)

        rng = random.Random(self.seed)  # noqa: S311 - shuffling, not secrets
        step = 0
        loss: float | None = None
        for epoch in range(1, plan.epochs + 1):
            order = list(range(len(datums)))
            rng.shuffle(order)
            lr = self.learning_rate * max(0.25, 1.0 - (epoch - 1) / plan.epochs)
            msg = _MESSAGES["training"][min(epoch, 3) - 1]
            for start in range(0, len(order), self.batch_size):
                if stop.is_set():
                    emit("stopped", step, epoch, loss, "Stopped")
                    return None
                t0 = time.monotonic()
                batch = [datums[i] for i in order[start : start + self.batch_size]]
                fb = tc.forward_backward(batch, loss_fn="cross_entropy")
                opt = tc.optim_step(
                    types.AdamParams(learning_rate=lr, beta1=0.9, beta2=0.95, eps=1e-8)
                )
                out = await fb
                await opt
                step += 1
                clock.add(time.monotonic() - t0)
                loss = self._nll(out, batch) or loss
                emit("training", step, epoch, loss, msg)

        emit("pouring", step, plan.epochs, loss, _MESSAGES["pouring"][0])
        saved = await tc.save_weights_for_sampler(name=f"{run_name}-sft")
        path: str = saved.path
        done = BlendEvent(
            phase="done",
            step=step,
            total_steps=plan.total_steps,
            epoch=plan.epochs,
            epochs=plan.epochs,
            loss=loss,
            eta_seconds=0,
            message="Ready",
            model_path=path,
        )
        on_event(done)
        return path

    async def sample(
        self,
        model_path: str | None,
        mode: Mode,
        prompt: str,
        *,
        n: int = 1,
        temperature: float = 0.76,
        max_tokens: int = 400,
    ) -> list[str]:
        """Write from `prompt` with a trained model, or the base model when `model_path` is None."""
        from tinker import types

        renderer = await asyncio.to_thread(self._rend)
        svc = self._svc()
        if model_path:
            sampler = await svc.create_sampling_client(model_path=model_path)
        else:
            sampler = await svc.create_sampling_client(base_model=self.base_model)
        gen_prompt = renderer.build_generation_prompt(chat_messages(mode, prompt), effort=0.0)

        async def draw(count: int, limit: int) -> list[str | None]:
            resp = await sampler.sample(
                prompt=gen_prompt,
                num_samples=count,
                sampling_params=types.SamplingParams(
                    max_tokens=limit, temperature=temperature, stop=renderer.get_stop_sequences()
                ),
            )
            return [self._text(renderer, s.tokens) for s in resp.sequences]

        # The base model sometimes thinks first, even at effort 0, and can run out of
        # room before it replies. Give those samples one retry with more room.
        texts = await draw(n, max_tokens)
        missing = [i for i, t in enumerate(texts) if t is None]
        if missing:
            for i, t in zip(
                missing, await draw(len(missing), max_tokens * _RETRY_ROOM), strict=True
            ):
                texts[i] = t
        done = [t for t in texts if t is not None]
        if not done:
            raise IncompleteReply(
                "The model ran out of room before it finished a reply. Try again."
            )
        return done
