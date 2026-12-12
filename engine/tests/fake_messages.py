"""A tiny Messages database with invented people and texts, same schema subset as chat.db."""

import sqlite3
from pathlib import Path

from tests.test_typedstream import blob

APPLE_EPOCH = 978_307_200
T0 = 1_765_000_000  # a fixed unix time


def ns(unix_seconds: int) -> int:
    return (unix_seconds - APPLE_EPOCH) * 1_000_000_000


SCHEMA = """
CREATE TABLE handle (ROWID INTEGER PRIMARY KEY, id TEXT);
CREATE TABLE chat (ROWID INTEGER PRIMARY KEY, chat_identifier TEXT, display_name TEXT);
CREATE TABLE chat_handle_join (chat_id INTEGER, handle_id INTEGER);
CREATE TABLE message (
  ROWID INTEGER PRIMARY KEY, text TEXT, attributedBody BLOB, handle_id INTEGER,
  date INTEGER, is_from_me INTEGER, associated_message_type INTEGER DEFAULT 0,
  item_type INTEGER DEFAULT 0
);
CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER, message_date INTEGER);
"""

# (chat, sender handle or None for me, seconds after T0, text, use attributedBody)
MESSAGES = [
    (1, 1, 0, "who's in for thursday trivia", False),
    (1, 2, 30, "me if the team name isn't a pun", False),
    (1, None, 90, "counterpoint: Quiz Khalifa", False),
    (1, None, 100, "i will not be taking questions", True),
    (1, 1, 200, "ok fine", False),
    (1, None, 260, "lol", False),  # too short to teach anything
    (2, 3, 1000, "did you finish the show", False),
    (2, None, 1100, "finished it at 2am, call me at (415) 555-0134 when you're done", True),
    (2, None, 1200, "Loved “did you finish the show”", False),  # old-style tapback
    (2, 3, 5000, "ok the ending though", False),
    (2, None, 5050, "Reacted 😮 to “ok the ending though”", False),  # newer text tapback
    (2, None, 5060, "https://example.com/clip", False),
    (2, None, 5070, "this scene broke me honestly", False),
]


def make_db(path: Path) -> Path:
    conn = sqlite3.connect(path)
    conn.executescript(SCHEMA)
    conn.executemany(
        "INSERT INTO handle VALUES (?, ?)",
        [(1, "+15550000001"), (2, "friend@example.com"), (3, "+15550000003")],
    )
    conn.executemany(
        "INSERT INTO chat VALUES (?, ?, ?)",
        [(1, "chat123", "Trivia night"), (2, "+15550000003", "")],
    )
    conn.executemany("INSERT INTO chat_handle_join VALUES (?, ?)", [(1, 1), (1, 2), (2, 3)])
    for i, (chat, handle, dt, text, attributed) in enumerate(MESSAGES, start=1):
        conn.execute(
            "INSERT INTO message (ROWID, text, attributedBody, handle_id, date, is_from_me)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (
                i,
                None if attributed else text,
                blob(text) if attributed else None,
                handle or 0,
                ns(T0 + dt),
                1 if handle is None else 0,
            ),
        )
        conn.execute("INSERT INTO chat_message_join VALUES (?, ?, ?)", (chat, i, ns(T0 + dt)))
    # A tapback reaction row that must be ignored.
    conn.execute(
        "INSERT INTO message (ROWID, text, handle_id, date, is_from_me, associated_message_type)"
        " VALUES (99, 'Liked a message', 0, ?, 1, 2001)",
        (ns(T0 + 95),),
    )
    conn.execute("INSERT INTO chat_message_join VALUES (1, 99, ?)", (ns(T0 + 95),))
    conn.commit()
    conn.close()
    return path
