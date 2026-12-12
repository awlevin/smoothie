from smoothie.ingest.imessage import ChatSummary
from smoothie.pairs import Pair
from smoothie.recipe import SUGGEST_GROUPS, SUGGEST_PEOPLE, newest, shares, suggest


def test_shares_split_evenly_and_pass_on_what_small_chats_leave():
    assert shares([5000, 5000], 1200) == [600, 600]
    assert shares([100, 5000, 5000], 1200) == [100, 550, 550]
    assert shares([10, 20], 1200) == [10, 20]
    assert sum(shares([7, 3000, 41, 900, 2], 1200)) == 1200
    assert shares([], 1200) == []
    assert sum(shares([1000, 1000, 1000], 1000)) == 1000


def _pair(i: int, held: bool = False) -> Pair:
    return Pair(f"p{i}", "chats", "chat", "Chat", "Person 1: hi", "words words words", held)


def test_newest_takes_the_latest_trainable_pairs_and_keeps_held_out_ones_among_them():
    pairs = [_pair(0), _pair(1), _pair(2, held=True), _pair(3)]
    assert [p.id for p in newest(pairs, 2)] == ["p1", "p2", "p3"]
    assert [p.id for p in newest(pairs, 0)] == []
    assert len(newest(pairs, 99)) == 4


def _chat(i: int, recent: int, others: int = 1) -> ChatSummary:
    return ChatSummary(i, f"Chat {i}", others, recent, None, recent_you_sent=recent)


def test_suggest_picks_the_most_written_people_and_groups_this_year():
    people = [(_chat(i, 1000 - i), 500) for i in range(20)]
    groups = [(_chat(100 + i, 900 - i, others=4), 500) for i in range(5)]
    quiet = [(_chat(200, 10), 500), (_chat(201, 5000), 3)]  # too few texts / pairs
    picked = suggest([*people, *groups, *quiet])
    assert picked == {*range(SUGGEST_PEOPLE), *range(100, 100 + SUGGEST_GROUPS)}
