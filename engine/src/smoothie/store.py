"""Smoothie's own small database: past blends and where their weights live."""

import json
import sqlite3
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from smoothie.pairs import Pair

_SCHEMA = """
CREATE TABLE IF NOT EXISTS blends (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL,
  pairs INTEGER NOT NULL,
  config TEXT NOT NULL,
  model_path TEXT,
  error TEXT
);
"""


@dataclass(frozen=True)
class Blend:
    id: str
    created_at: str
    status: str
    pairs: int
    config: dict[str, Any]
    model_path: str | None
    error: str | None


class Store:
    def __init__(self, home: Path) -> None:
        self.home = home
        self._db = sqlite3.connect(home / "smoothie.db", check_same_thread=False)
        self._db.row_factory = sqlite3.Row
        self._db.executescript(_SCHEMA)

    def create_blend(self, blend_id: str, pairs: list[Pair], config: dict[str, Any]) -> None:
        """Record a blend and keep a local copy of exactly what it trained on."""
        run = self.home / "runs" / blend_id
        run.mkdir(parents=True, exist_ok=True)
        (run / "pairs.jsonl").write_text(
            "".join(p.to_json() + "\n" for p in pairs), encoding="utf-8"
        )
        with self._db:
            self._db.execute(
                "INSERT INTO blends (id, created_at, status, pairs, config) VALUES (?, ?, ?, ?, ?)",
                (
                    blend_id,
                    datetime.now(UTC).isoformat(),
                    "running",
                    len(pairs),
                    json.dumps(config),
                ),
            )

    def finish_blend(
        self, blend_id: str, status: str, model_path: str | None = None, error: str | None = None
    ) -> None:
        with self._db:
            self._db.execute(
                "UPDATE blends SET status = ?, model_path = ?, error = ? WHERE id = ?",
                (status, model_path, error, blend_id),
            )

    def latest_ready(self) -> Blend | None:
        row = self._db.execute(
            "SELECT * FROM blends WHERE status = 'done' ORDER BY created_at DESC LIMIT 1"
        ).fetchone()
        if row is None:
            return None
        return Blend(**{**dict(row), "config": json.loads(row["config"])})

    def mark_interrupted(self) -> None:
        """A blend still 'running' at startup died with the last process."""
        with self._db:
            self._db.execute(
                "UPDATE blends SET status = 'failed', error = 'Smoothie quit mid-blend'"
                " WHERE status = 'running'"
            )
