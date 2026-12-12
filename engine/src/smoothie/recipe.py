"""Gather the pairs for a blend from the user's picks."""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

from smoothie import seed
from smoothie.ingest import contacts, imessage
from smoothie.pairs import Pair, chat_pairs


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
        pairs = self.chat_pairs(picks.chat_ids)
        if picks.use_base:
            pairs = [*self.base(), *pairs]
        return [p for p in pairs if p.id not in picks.removed]
