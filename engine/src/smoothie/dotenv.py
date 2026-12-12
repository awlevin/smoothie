"""Read `KEY=value` lines from a `.env` file into the environment.

Values already set in the environment win, so a one-off
`TINKER_API_KEY=… uv run smoothie` still overrides the file.
"""

import os
from pathlib import Path


def load(path: Path) -> list[str]:
    """Set unset variables from `path`. Returns the names it set."""
    if not path.is_file():
        return []
    loaded = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, _, value = line.removeprefix("export ").partition("=")
        name, value = name.strip(), value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        if name and name not in os.environ:
            os.environ[name] = value
            loaded.append(name)
    return loaded


def load_nearest(start: Path) -> list[str]:
    """Load `.env` files from `start` up to the repo root. Nearer files win."""
    loaded: list[str] = []
    for folder in [start, *start.parents]:
        loaded += load(folder / ".env")
        if (folder / ".git").exists() or folder == Path.home():
            break
    return loaded
