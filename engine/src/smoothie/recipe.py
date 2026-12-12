"""Gather the pairs for a blend from the user's picks."""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

from smoothie import seed
from smoothie.ingest import contacts, imessage
from smoothie.pairs import Pair, chat_pairs

CHAT_PAIR_BUDGET = 1200
"""Most of your own pairs one blend trains on: about twice the base set, so your
voice comes through without drowning out the range of the human base. Keep in step
with `CHAT_PAIR_BUDGET` in web/src/api/plan.ts."""


SUGGEST_PEOPLE = 12
SUGGEST_GROUPS = 3
_SUGGEST_MIN_RECENT = 40  # your texts in the past year
_SUGGEST_MIN_PAIRS = 20


def suggest(chats: Sequence[tuple[imessage.ChatSummary, int]]) -> set[int]:
    """The chats you've written in most this year: one-on-ones and a few groups.

    Recent writing sounds like you now, and a mix of people and groups gives range.
    """
    live = sorted(
        (
            c
            for c, pairs in chats
            if pairs >= _SUGGEST_MIN_PAIRS and c.recent_you_sent >= _SUGGEST_MIN_RECENT
        ),
        key=lambda c: c.recent_you_sent,
        reverse=True,
    )
    people = [c.id for c in live if c.others == 1][:SUGGEST_PEOPLE]
    groups = [c.id for c in live if c.others > 1][:SUGGEST_GROUPS]
    return {*people, *groups}


def shares(sizes: Sequence[int], budget: int) -> list[int]:
    """Split `budget` evenly across chats; a small chat's unused share goes to the rest.

    The total is always min(sum(sizes), budget).
    """
    out = [0] * len(sizes)
    left = budget
    open_ = sorted(range(len(sizes)), key=lambda i: sizes[i])
    while open_ and left > 0:
        each, extra = divmod(left, len(open_))
        i = open_[0]
        if sizes[i] <= each:
            out[i] = sizes[i]
            left -= sizes[i]
            open_.pop(0)
            continue
        for rank, j in enumerate(open_):
            out[j] = each + (1 if rank >= len(open_) - extra else 0)
        break
    return out


def newest(pairs: Sequence[Pair], n: int) -> list[Pair]:
    """The newest pairs holding `n` trainable ones, plus held-out ones among them.

    Pairs come oldest first. Recent texts sound most like you now.
    """
    taken: list[Pair] = []
    trainable = 0
    for p in reversed(pairs):
        if trainable >= n:
            break
        taken.append(p)
        trainable += not p.held_out
    return taken[::-1]


@dataclass(frozen=True)
class Picks:
    chat_ids: tuple[int, ...] = ()
    use_base: bool = True
    removed: frozenset[str] = frozenset()


class Pantry:
    """Builds pairs on demand and caches them. One per server."""

    def __init__(
        self,
        messages_db: Path = imessage.MESSAGES_DB,
        load_contacts: Callable[[], contacts.Contacts] = contacts.load,
        load_seed: Callable[[], list[Pair]] = seed.load,
    ) -> None:
        self.messages_db = messages_db
        self._load_contacts = load_contacts
        self._load_seed = load_seed
        self._seed: list[Pair] | None = None
        self._chats: dict[int, tuple[str, list[Pair]]] = {}

    def base(self) -> list[Pair]:
        if self._seed is None:
            self._seed = self._load_seed()
        return self._seed

    def chat_list(self) -> list[tuple[imessage.ChatSummary, int]]:
        """Every chat you've written in, with how many pairs it would train on."""
        conn = imessage.connect(self.messages_db)
        try:
            out = []
            for chat in imessage.list_chats(conn, self._load_contacts()):
                key = chat.id
                cached = self._chats.get(key)
                if cached is None or cached[0] != str(chat.last_active):
                    pairs = chat_pairs(chat.id, chat.name, imessage.iter_messages(conn, chat.id))
                    self._chats[key] = (str(chat.last_active), pairs)
                trainable = sum(not p.held_out for p in self._chats[key][1])
                out.append((chat, trainable))
            return out
        finally:
            conn.close()

    def chat_pairs(self, chat_ids: Sequence[int]) -> list[Pair]:
        missing = [c for c in chat_ids if c not in self._chats]
        if missing:
            self.chat_list()
        return [p for c in chat_ids for p in self._chats.get(c, ("", []))[1]]

    def gather(self, picks: Picks) -> list[Pair]:
        """Your pairs, within `CHAT_PAIR_BUDGET` and spread across chats, then the base."""
        self.chat_pairs(picks.chat_ids)
        per_chat = [self._chats.get(c, ("", []))[1] for c in picks.chat_ids]
        sizes = [sum(not p.held_out for p in chat) for chat in per_chat]
        pairs = [
            p
            for chat, n in zip(per_chat, shares(sizes, CHAT_PAIR_BUDGET), strict=True)
            for p in newest(chat, n)
        ]
        if picks.use_base:
            pairs = [*self.base(), *pairs]
        return [p for p in pairs if p.id not in picks.removed]
