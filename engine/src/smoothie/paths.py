"""Where Smoothie keeps its files. Never inside the repo."""

import os
from pathlib import Path

MESSAGES_DB = Path.home() / "Library" / "Messages" / "chat.db"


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
