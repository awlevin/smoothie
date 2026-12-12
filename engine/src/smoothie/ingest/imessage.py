"""Read chats from the macOS Messages database, read-only.

Reading `~/Library/Messages/chat.db` needs Full Disk Access for the app that
runs Smoothie (Terminal, iTerm, …). We open it read-only and never write.
"""

import sqlite3
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from smoothie.ingest.typedstream import decode_attributed_body
from smoothie.paths import MESSAGES_DB

# Seconds between 1970-01-01 and Apple's epoch, 2001-01-01.
_APPLE_EPOCH = 978_307_200
# Placeholder Messages puts where an attachment sat in the text.
_OBJECT_REPLACEMENT = "￼"


class AccessError(Exception):
    """Smoothie can't read the Messages database, usually for lack of Full Disk Access."""


@dataclass(frozen=True)
class ChatSummary:
    id: int
    name: str
    others: int
    you_sent: int
    last_active: datetime | None


@dataclass(frozen=True)
class Message:
    id: int
    sender: str  # "me" or the other person's handle id
    text: str
    sent_at: datetime


def apple_time(value: int | None) -> datetime | None:
    """Messages stores nanoseconds since 2001 (older macOS: seconds)."""
    if not value:
        return None
    seconds = value / 1e9 if value > 1e11 else float(value)
    return datetime.fromtimestamp(seconds + _APPLE_EPOCH, tz=UTC)


def connect(path: Path = MESSAGES_DB) -> sqlite3.Connection:
    if not path.exists():
        raise AccessError(f"No Messages database at {path}.")
    try:
        conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        conn.execute("SELECT 1 FROM message LIMIT 1")
    except sqlite3.DatabaseError as e:
        raise AccessError(
            "Can't open the Messages database. Give your terminal Full Disk Access in "
            "System Settings > Privacy & Security, then restart it."
        ) from e
    conn.row_factory = sqlite3.Row
    return conn


# Real messages only: no tapbacks/reactions (associated_message_type != 0),
# no group events (item_type != 0).
_REAL = "m.associated_message_type = 0 AND m.item_type = 0"


def list_chats(conn: sqlite3.Connection) -> list[ChatSummary]:
    rows = conn.execute(
        f"""
        SELECT c.ROWID AS id,
               COALESCE(NULLIF(c.display_name, ''), c.chat_identifier) AS name,
               (SELECT COUNT(*) FROM chat_handle_join h WHERE h.chat_id = c.ROWID) AS others,
               SUM(CASE WHEN m.is_from_me = 1 AND {_REAL} THEN 1 ELSE 0 END) AS you_sent,
               MAX(m.date) AS last_date
        FROM chat c
        JOIN chat_message_join j ON j.chat_id = c.ROWID
        JOIN message m ON m.ROWID = j.message_id
        GROUP BY c.ROWID
        HAVING you_sent > 0
        ORDER BY you_sent DESC
        """  # noqa: S608 - _REAL is a constant
    ).fetchall()
    return [
        ChatSummary(
            id=r["id"],
            name=r["name"],
            others=max(1, r["others"]),
            you_sent=r["you_sent"],
            last_active=apple_time(r["last_date"]),
        )
        for r in rows
    ]


def _clean(text: str | None) -> str:
    if not text:
        return ""
    return text.replace(_OBJECT_REPLACEMENT, "").strip()


def iter_messages(conn: sqlite3.Connection, chat_id: int) -> Iterator[Message]:
    """Messages in one chat, oldest first, with text from `attributedBody` when needed."""
    rows = conn.execute(
        f"""
        SELECT m.ROWID AS id, m.text, m.attributedBody, m.is_from_me, m.date,
               h.id AS handle
        FROM chat_message_join j
        JOIN message m ON m.ROWID = j.message_id
        LEFT JOIN handle h ON h.ROWID = m.handle_id
        WHERE j.chat_id = ? AND {_REAL}
        ORDER BY m.date
        """,  # noqa: S608 - _REAL is a constant
        (chat_id,),
    )
    for r in rows:
        text = _clean(r["text"]) or _clean(decode_attributed_body(r["attributedBody"]))
        sent_at = apple_time(r["date"])
        if not text or sent_at is None:
            continue
        yield Message(
            id=r["id"],
            sender="me" if r["is_from_me"] else (r["handle"] or "unknown"),
            text=text,
            sent_at=sent_at,
        )
