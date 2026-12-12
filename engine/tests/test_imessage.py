from pathlib import Path

import pytest

from smoothie.ingest.contacts import load
from smoothie.ingest.imessage import AccessError, connect, iter_messages, list_chats
from smoothie.pairs import chat_pairs
from tests.fake_contacts import make_contacts
from tests.fake_messages import make_db


@pytest.fixture
def db(tmp_path: Path):
    conn = connect(make_db(tmp_path / "chat.db"))
    yield conn
    conn.close()


def test_missing_db_is_an_access_error(tmp_path: Path):
    with pytest.raises(AccessError):
        connect(tmp_path / "nope.db")


def test_list_chats_counts_only_real_messages(db):
    chats = {c.name: c for c in list_chats(db)}
    assert chats["Trivia night"].others == 2
    assert chats["Trivia night"].you_sent == 3  # the tapback row is ignored
    assert chats["(555) 000-0003"].others == 1
    assert chats["(555) 000-0003"].handle == "(555) 000-0003"
    assert chats["Trivia night"].handle is None


def test_list_chats_counts_your_recent_texts(db):
    from datetime import UTC, datetime

    from tests.fake_messages import T0

    after = {
        c.id: c.recent_you_sent
        for c in list_chats(db, since=datetime.fromtimestamp(T0 + 3000, UTC))
    }
    assert after == {1: 0, 2: 3}


def test_list_chats_names_people_from_contacts(db, tmp_path: Path):
    chats = {c.id: c for c in list_chats(db, load(make_contacts(tmp_path / "ab")))}
    assert chats[2].name == "Theo"
    assert chats[2].handle == "(555) 000-0003"
    assert chats[1].name == "Trivia night"  # a group's own name wins


def test_messages_decode_attributed_body(db):
    texts = [m.text for m in iter_messages(db, 1)]
    assert "i will not be taking questions" in texts
    assert "Liked a message" not in texts


def test_chat_pairs(db):
    pairs = chat_pairs(1, "Trivia night", iter_messages(db, 1))
    assert len(pairs) == 1
    (p,) = pairs
    assert (
        p.prompt
        == "Person 1: who's in for thursday trivia\nPerson 2: me if the team name isn't a pun"
    )
    assert p.target == "counterpoint: Quiz Khalifa\ni will not be taking questions"
    assert "+1555" not in p.prompt and "example.com" not in p.prompt


def test_chat_pairs_scrub_and_skip_tapbacks(db):
    pairs = chat_pairs(2, "Theo", iter_messages(db, 2))
    assert [p.target for p in pairs] == [
        "finished it at 2am, call me at [phone] when you're done",
        "this scene broke me honestly",  # no tapback, no bare link line
    ]
