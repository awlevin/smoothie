"""Turn raw writing into training pairs: a prompt and the text a person wrote."""

import hashlib
import json
import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import timedelta
from typing import Literal

from smoothie.ingest.imessage import Message
from smoothie.scrub import scrub

Source = Literal["base", "chats", "posts", "sites"]
Mode = Literal["chat", "spark"]

# Back-to-back texts from one person within this gap count as one turn.
TURN_GAP = timedelta(minutes=10)
# Context only reaches this far back from a reply.
CONTEXT_WINDOW = timedelta(hours=6)
MAX_CONTEXT_TURNS = 8
MIN_TARGET_WORDS = 3
HOLD_OUT_EVERY = 20  # about 5%

# Reactions sent to phones without iMessage reactions arrive as text. They aren't writing.
_TAPBACK = re.compile(
    r"^(?:(?:Loved|Liked|Disliked|Laughed at|Emphasized|Questioned)"
    r"|Reacted .{1,16}? to"
    r"|Removed an? .{1,16}? from) [“\"]"
)
_LINK_LINE = "[link]"


@dataclass(frozen=True)
class Pair:
    id: str
    source: Source
    mode: Mode
    label: str
    prompt: str
    target: str
    held_out: bool

    def to_json(self) -> str:
        return json.dumps(self.__dict__, ensure_ascii=False)


def held_out(pair_id: str) -> bool:
    digest = hashlib.sha256(pair_id.encode()).digest()
    return int.from_bytes(digest[:4], "big") % HOLD_OUT_EVERY == 0


@dataclass
class _Turn:
    sender: str
    texts: list[str]
    first: Message
    last: Message


def _turns(messages: Iterable[Message]) -> list[_Turn]:
    turns: list[_Turn] = []
    for m in messages:
        if _TAPBACK.match(m.text):
            continue
        prev = turns[-1] if turns else None
        if prev and prev.sender == m.sender and m.sent_at - prev.last.sent_at <= TURN_GAP:
            prev.texts.append(m.text)
            prev.last = m
        else:
            turns.append(_Turn(m.sender, [m.text], m, m))
    return turns


def _without_bare_links(text: str) -> str:
    """A line that's only a link teaches nothing about how you write."""
    return "\n".join(line for line in text.split("\n") if line.strip() != _LINK_LINE)


def _useful_target(text: str) -> bool:
    words = [w for w in text.split() if not w.startswith("[link]")]
    return len(words) >= MIN_TARGET_WORDS


def chat_pairs(chat_id: int, label: str, messages: Iterable[Message]) -> list[Pair]:
    """One pair per turn you sent: the recent thread as the prompt, your turn as the target.

    Other people show up as "Person 1", "Person 2"… by order of appearance, never by
    phone number or email.
    """
    turns = _turns(messages)
    speakers: dict[str, str] = {}

    def speaker(sender: str) -> str:
        if sender == "me":
            return "You"
        if sender not in speakers:
            speakers[sender] = f"Person {len(speakers) + 1}"
        return speakers[sender]

    pairs: list[Pair] = []
    for i, turn in enumerate(turns):
        speaker(turn.sender)  # number people in order of appearance
        if turn.sender != "me":
            continue
        target = _without_bare_links(scrub("\n".join(turn.texts)))
        if not _useful_target(target):
            continue
        context = [
            t
            for t in turns[max(0, i - MAX_CONTEXT_TURNS) : i]
            if turn.first.sent_at - t.last.sent_at <= CONTEXT_WINDOW
        ]
        if not any(t.sender != "me" for t in context):
            continue
        prompt = "\n".join(f"{speaker(t.sender)}: {scrub(' / '.join(t.texts))}" for t in context)
        pair_id = f"chat-{chat_id}-{turn.first.id}"
        pairs.append(
            Pair(
                id=pair_id,
                source="chats",
                mode="chat",
                label=label,
                prompt=prompt,
                target=target,
                held_out=held_out(pair_id),
            )
        )
    return pairs
