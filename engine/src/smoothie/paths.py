"""Where Smoothie keeps its files. Never inside the repo."""

import os
from pathlib import Path

MESSAGES_DB = Path(
    os.environ.get("SMOOTHIE_MESSAGES_DB") or Path.home() / "Library" / "Messages" / "chat.db"
)
"""`SMOOTHIE_MESSAGES_DB` points at another database, such as an invented one for demos."""

CONTACTS_DIR = Path(
    os.environ.get("SMOOTHIE_CONTACTS_DIR")
    or Path.home() / "Library" / "Application Support" / "AddressBook"
)
"""Where macOS keeps Contacts. `SMOOTHIE_CONTACTS_DIR` points elsewhere (empty: no names)."""


def home() -> Path:
    """Smoothie's data folder. `SMOOTHIE_HOME` overrides it (tests use this)."""
    override = os.environ.get("SMOOTHIE_HOME")
    path = (
        Path(override) if override else Path.home() / "Library" / "Application Support" / "Smoothie"
    )
    path.mkdir(parents=True, exist_ok=True)
    return path


def cache() -> Path:
    path = home() / "cache"
    path.mkdir(parents=True, exist_ok=True)
    return path
