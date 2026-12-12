"""Runs one blend at a time in the background and fans its events out to listeners."""

import asyncio
import dataclasses
import secrets
from collections.abc import AsyncIterator, Callable
from typing import Any

from smoothie.blenders.tinker import BlendEvent, TinkerBlender, explain
from smoothie.pairs import Pair
from smoothie.store import Store


class Busy(Exception):
    pass


class Runner:
    def __init__(self, store: Store, make_blender: Callable[[], TinkerBlender]) -> None:
        self.store = store
        self.make_blender = make_blender
        self.blend_id: str | None = None
        self.events: list[dict[str, Any]] = []
        self._task: asyncio.Task[None] | None = None
        self._stop = asyncio.Event()
        self._changed = asyncio.Condition()
        self._pending: set[asyncio.Task[None]] = set()

    @property
    def running(self) -> bool:
        return self._task is not None and not self._task.done()

    def start(self, pairs: list[Pair], config: dict[str, Any]) -> str:
        if self.running:
            raise Busy
        blend_id = secrets.token_hex(4)
        self.store.create_blend(blend_id, pairs, config)
        self.blend_id = blend_id
        self.events = []
        self._stop = asyncio.Event()
        self._task = asyncio.create_task(self._run(blend_id, pairs))
        return blend_id

    def stop(self) -> None:
        self._stop.set()

    async def _publish(self, event: BlendEvent) -> None:
        async with self._changed:
            self.events.append(dataclasses.asdict(event))
            self._changed.notify_all()

    async def _run(self, blend_id: str, pairs: list[Pair]) -> None:
        loop = asyncio.get_running_loop()

        def on_event(e: BlendEvent) -> None:
            task = loop.create_task(self._publish(e))
            self._pending.add(task)
            task.add_done_callback(self._pending.discard)

        try:
            blender = self.make_blender()
            path = await blender.train(pairs, on_event, self._stop, f"smoothie-{blend_id}")
        except Exception as e:  # any failure ends the blend and is shown to the user
            await asyncio.gather(*self._pending)
            message = explain(e)
            self.store.finish_blend(blend_id, "failed", error=message)
            last = self.events[-1] if self.events else {}
            await self._publish(
                BlendEvent(
                    phase="failed",
                    step=last.get("step", 0),
                    total_steps=last.get("total_steps", 0),
                    epoch=last.get("epoch", 1),
                    epochs=last.get("epochs", 1),
                    loss=last.get("loss"),
                    eta_seconds=None,
                    message="The blend failed",
                    error=message,
                )
            )
            return
        await asyncio.gather(*self._pending)  # publish queued events first
        self.store.finish_blend(blend_id, "done" if path else "stopped", model_path=path)

    async def follow(self) -> AsyncIterator[dict[str, Any]]:
        """Every event of the current blend, from the start, until it ends."""
        sent = 0

        def ready() -> bool:
            return len(self.events) > sent or not self.running

        while True:
            async with self._changed:
                await self._changed.wait_for(ready)
                fresh = self.events[sent:]
            for e in fresh:
                yield e
                sent += 1
                if e["phase"] in ("done", "failed", "stopped"):
                    return
            if not fresh and not self.running:
                return
