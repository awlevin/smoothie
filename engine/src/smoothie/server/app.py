"""The local API the UI talks to. Bound to 127.0.0.1 and locked with a per-launch token."""

import asyncio
import hmac
import json
from collections.abc import Callable
from dataclasses import dataclass, field
from importlib import resources
from pathlib import Path
from typing import Annotated, Any, Literal, cast

from fastapi import Body, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

from smoothie import keys, seed
from smoothie.blenders.tinker import TinkerBlender, explain
from smoothie.ingest.imessage import AccessError
from smoothie.pairs import Mode, Pair
from smoothie.recipe import Pantry, Picks, suggest
from smoothie.server.runner import Busy, Runner
from smoothie.store import Store

SECONDS_PER_STEP_GUESS = 8.0


class Model(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Status(Model):
    messages_ok: bool
    messages_error: str | None
    tinker_key: bool
    tinker_key_from: Literal["env", "keychain"] | None
    blend_ready: bool
    running: bool


class BaseInfo(Model):
    pairs: int
    writers: int
    label: str
    credit: str
    license: str
    url: str


class ChatOut(Model):
    id: str
    name: str
    others: int
    you_sent: int
    pairs: int
    last_active: str
    handle: str | None = None
    suggested: bool = False


class Line(Model):
    from_: str = Field(alias="from")
    text: str


class PairOut(Model):
    id: str
    kind: Literal["chat", "brief"]
    source: Literal["base", "chats", "posts", "sites"]
    label: str
    context: list[Line] = []
    brief: str | None = None
    text: str
    held_out: bool


class PicksIn(Model):
    chat_ids: list[str] = []
    use_base: bool = True
    removed: list[str] = []

    def picks(self) -> Picks:
        return Picks(
            chat_ids=tuple(int(c) for c in self.chat_ids),
            use_base=self.use_base,
            removed=frozenset(self.removed),
        )


class PlanOut(Model):
    pairs: int
    epochs: int
    batch_size: int
    lora_rank: int
    total_steps: int
    seconds_per_step: float


class ReplyIn(Model):
    model: Literal["smoothie", "base"]
    mode: Mode
    prompt: str


class KeyIn(Model):
    key: str = Field(min_length=8)

    @field_validator("key")
    @classmethod
    def tinker_shape(cls, v: str) -> str:
        v = v.strip()
        if not v.startswith("tml-"):
            raise ValueError("Tinker keys start with tml-. Copy it again from the Tinker console.")
        return v


def _pair_out(p: Pair) -> PairOut:
    if p.mode == "chat":
        lines = []
        for raw in p.prompt.splitlines():
            who, _, text = raw.partition(": ")
            lines.append(Line.model_validate({"from": who, "text": text}))
        return PairOut(
            id=p.id,
            kind="chat",
            source=p.source,
            label=p.label,
            context=lines,
            text=p.target,
            held_out=p.held_out,
        )
    brief = p.prompt.removeprefix("Spark: ")
    return PairOut(
        id=p.id,
        kind="brief",
        source=p.source,
        label=p.label,
        brief=brief,
        text=p.target,
        held_out=p.held_out,
    )


@dataclass
class Deps:
    store: Store
    pantry: Pantry
    make_blender: Callable[[], TinkerBlender] = field(
        default=lambda: TinkerBlender(api_key=keys.get("tinker"))
    )
    get_key: Callable[[str], str | None] = keys.get
    key_source: Callable[[str], str | None] = keys.source
    put_key: Callable[[str, str], None] = keys.put
    delete_key: Callable[[str], object] = keys.delete


def create_app(token: str, port: int, deps: Deps, static_dir: Path | None = None) -> FastAPI:
    app = FastAPI(title="Smoothie", docs_url=None, redoc_url=None)
    runner = Runner(deps.store, deps.make_blender)
    deps.store.mark_interrupted()
    allowed_hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}

    @app.middleware("http")
    async def guard(request: Request, call_next: Any) -> Response:
        # A page on another site can't reach us: wrong Host (DNS rebinding) or no token.
        if request.headers.get("host") not in allowed_hosts:
            return JSONResponse({"detail": "Wrong host"}, status_code=403)
        if request.url.path.startswith("/api/"):
            sent = request.headers.get("authorization", "")
            if not hmac.compare_digest(sent.encode(), f"Bearer {token}".encode()):
                return JSONResponse({"detail": "Missing or wrong token"}, status_code=401)
        return await call_next(request)

    @app.get("/api/status", response_model=Status)
    async def status() -> Status:
        error = None
        try:
            await asyncio.to_thread(deps.pantry.chat_list)
        except AccessError as e:
            error = str(e)
        return Status(
            messages_ok=error is None,
            messages_error=error,
            tinker_key=bool(deps.get_key("tinker")),
            tinker_key_from=cast(Any, deps.key_source("tinker")),
            blend_ready=deps.store.latest_ready() is not None,
            running=runner.running,
        )

    @app.get("/api/base", response_model=BaseInfo)
    async def base() -> BaseInfo:
        pairs = await asyncio.to_thread(deps.pantry.base)
        s = seed.POSEL_TWEETS
        return BaseInfo(
            pairs=sum(not p.held_out for p in pairs),
            writers=s.writers,
            label=s.label,
            credit=s.credit,
            license=s.license,
            url=s.homepage,
        )

    @app.get("/api/chats", response_model=list[ChatOut])
    async def chats() -> list[ChatOut]:
        try:
            rows = await asyncio.to_thread(deps.pantry.chat_list)
        except AccessError as e:
            raise HTTPException(status_code=403, detail=str(e)) from e
        picks = suggest(rows)
        return [
            ChatOut(
                id=str(c.id),
                name=c.name,
                others=c.others,
                you_sent=c.you_sent,
                pairs=n,
                last_active=c.last_active.isoformat() if c.last_active else "",
                handle=c.handle,
                suggested=c.id in picks,
            )
            for c, n in rows
            if n > 0
        ]

    @app.post("/api/pairs", response_model=list[PairOut])
    async def pairs(body: PicksIn) -> list[PairOut]:
        gathered = await asyncio.to_thread(deps.pantry.gather, body.picks())
        return [_pair_out(p) for p in gathered]

    @app.post("/api/blend/plan", response_model=PlanOut)
    async def plan(body: PicksIn) -> PlanOut:
        gathered = await asyncio.to_thread(deps.pantry.gather, body.picks())
        p = deps.make_blender().plan(sum(not x.held_out for x in gathered))
        return PlanOut(
            pairs=p.pairs,
            epochs=p.epochs,
            batch_size=p.batch_size,
            lora_rank=p.lora_rank,
            total_steps=p.total_steps,
            seconds_per_step=SECONDS_PER_STEP_GUESS,
        )

    @app.post("/api/blend")
    async def start(body: PicksIn) -> dict[str, str]:
        if not deps.get_key("tinker"):
            raise HTTPException(status_code=400, detail="Add your Tinker key first.")
        gathered = await asyncio.to_thread(deps.pantry.gather, body.picks())
        if not any(not p.held_out for p in gathered):
            raise HTTPException(status_code=400, detail="Pick something to blend first.")
        try:
            blend_id = runner.start(gathered, body.model_dump(by_alias=True))
        except Busy as e:
            raise HTTPException(status_code=409, detail="A blend is already running.") from e
        return {"id": blend_id}

    @app.post("/api/blend/stop", status_code=204)
    async def stop() -> None:
        runner.stop()

    @app.get("/api/blend/events")
    async def events() -> StreamingResponse:
        async def stream():
            async for e in runner.follow():
                camel = {to_camel(k): v for k, v in e.items()}
                yield f"data: {json.dumps(camel)}\n\n"

        return StreamingResponse(
            stream(), media_type="text/event-stream", headers={"Cache-Control": "no-store"}
        )

    @app.post("/api/reply")
    async def reply(body: ReplyIn) -> dict[str, str]:
        if not deps.get_key("tinker"):
            raise HTTPException(status_code=400, detail="Add your Tinker key first.")
        path = None
        if body.model == "smoothie":
            ready = deps.store.latest_ready()
            if ready is None:
                raise HTTPException(status_code=409, detail="Blend a Smoothie first.")
            path = ready.model_path
        try:
            (text,) = await deps.make_blender().sample(path, body.mode, body.prompt)
        except Exception as e:  # Tinker's errors become one sentence for the UI
            raise HTTPException(status_code=502, detail=explain(e)) from e
        return {"text": text}

    @app.put("/api/keys/tinker", status_code=204)
    async def put_key(body: Annotated[KeyIn, Body()]) -> None:
        deps.put_key("tinker", body.key)

    @app.delete("/api/keys/tinker", status_code=204)
    async def delete_key() -> None:
        deps.delete_key("tinker")

    if static_dir is None:
        bundled = resources.files("smoothie") / "static"
        static_dir = Path(str(bundled)) if bundled.is_dir() else None
    if static_dir and static_dir.is_dir():
        app.mount("/", StaticFiles(directory=static_dir, html=True), name="ui")

    return app
