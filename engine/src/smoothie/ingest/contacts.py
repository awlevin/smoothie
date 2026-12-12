"""Names for Messages handles, from the macOS Contacts databases, read-only.

Messages stores only phone numbers and emails. Contacts keeps one database per
account (iCloud, Google, On My Mac) under `AddressBook/Sources/*/`. Names stay on
this Mac: they label chats in the UI and never go into training data.
"""

import re
import sqlite3
from dataclasses import dataclass
from pathlib import Path

from smoothie.paths import CONTACTS_DIR

_DB_NAME = "AddressBook-v22.abcddb"
_NON_DIGIT = re.compile(r"\D")
_US = re.compile(r"^\+1(\d{3})(\d{3})(\d{4})$")
_GROUP_NAMES_SHOWN = 3


@dataclass(frozen=True)
class Person:
    full: str
    first: str


def handle_key(handle: str) -> str:
    """One key for every way a handle gets written: +1 (847) 555-0100 and 8475550100 match."""
    h = handle.strip().lower()
    if "@" in h:
        return h
    digits = _NON_DIGIT.sub("", h)
    if len(digits) < 7:  # short codes and odd ids: match exactly
        return digits or h
    return digits[-10:]


def pretty_handle(handle: str) -> str:
    m = _US.match(handle.strip())
    return f"({m[1]}) {m[2]}-{m[3]}" if m else handle


def _person(
    first: str | None, last: str | None, nick: str | None, org: str | None
) -> Person | None:
    first, last, nick, org = (x.strip() if x else "" for x in (first, last, nick, org))
    full = " ".join(x for x in (first, last) if x) or nick or org
    if not full:
        return None
    return Person(full=full, first=first or nick or full)


class Contacts:
    def __init__(self, people: dict[str, Person] | None = None) -> None:
        self._people = people or {}

    def __len__(self) -> int:
        return len(self._people)

    def person(self, handle: str) -> Person | None:
        return self._people.get(handle_key(handle))

    def chat_name(self, display_name: str | None, handles: list[str]) -> str:
        """What Messages would show: the group's own name, else who's in it."""
        if display_name and display_name.strip():
            return display_name.strip()
        if not handles:
            return "Unknown chat"
        if len(handles) == 1:
            p = self.person(handles[0])
            return p.full if p else pretty_handle(handles[0])
        names = []
        for h in handles:
            p = self.person(h)
            names.append(p.first if p else pretty_handle(h))
        names.sort(key=lambda n: (n.startswith(("(", "+")) or n[:1].isdigit(), n.lower()))
        if len(names) <= _GROUP_NAMES_SHOWN:
            return f"{', '.join(names[:-1])} and {names[-1]}"
        rest = len(names) - _GROUP_NAMES_SHOWN
        shown = ", ".join(names[:_GROUP_NAMES_SHOWN])
        return f"{shown} and {rest} {'other' if rest == 1 else 'others'}"


def _read(path: Path, into: dict[str, Person]) -> None:
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        people: dict[int, Person] = {}
        for pk, first, last, nick, org in conn.execute(
            "SELECT Z_PK, ZFIRSTNAME, ZLASTNAME, ZNICKNAME, ZORGANIZATION FROM ZABCDRECORD"
        ):
            p = _person(first, last, nick, org)
            if p:
                people[pk] = p
        for owner, value in [
            *conn.execute("SELECT ZOWNER, ZFULLNUMBER FROM ZABCDPHONENUMBER"),
            *conn.execute("SELECT ZOWNER, ZADDRESS FROM ZABCDEMAILADDRESS"),
        ]:
            if value and owner in people:
                into.setdefault(handle_key(value), people[owner])
    finally:
        conn.close()


def load(folder: Path = CONTACTS_DIR) -> Contacts:
    """Every Contacts account's names. Contacts are optional: any failure gives no names."""
    people: dict[str, Person] = {}
    for path in [folder / _DB_NAME, *sorted(folder.glob(f"Sources/*/{_DB_NAME}"))]:
        if path.exists():
            try:
                _read(path, people)
            except sqlite3.DatabaseError:
                continue
    return Contacts(people)
