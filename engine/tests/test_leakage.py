"""The leakage probes, on invented text with a fake model that memorized some replies."""

import math
from typing import Any

from smoothie.experiments import leakage
from smoothie.pairs import Pair

HEADER, END, STOP = 1000, 1001, 1002


def is_special(t: int) -> bool:
    return t >= HEADER


class FakeInput:
    def __init__(self, tokens: list[int]) -> None:
        self.tokens = tokens

    def to_ints(self) -> list[int]:
        return self.tokens


class FakeTokenizer:
    def decode(self, tokens: list[int]) -> str:
        return "".join(chr(t) for t in tokens if t < HEADER)


class FakeRenderer:
    """One char, one token. The reply sits between a header and end tokens, like Inkling."""

    tokenizer = FakeTokenizer()

    def build_supervised_example(self, messages: list[dict[str, str]], **_: Any):
        prompt = [ord(c) for m in messages[:-1] for c in m["content"]]
        reply = [HEADER, *(ord(c) for c in messages[-1]["content"]), END, STOP]
        return FakeInput(prompt + reply), [0.0] * len(prompt) + [1.0] * len(reply)


class Seq:
    def __init__(self, tokens: list[int]) -> None:
        self.tokens = tokens


class Resp:
    def __init__(self, tokens: list[int]) -> None:
        self.sequences = [Seq(tokens)]


class MemorizingSampler:
    """Confident on sequences it 'trained' on, and finishes them word for word."""

    def __init__(self, memorized: list[tuple[int, ...]]) -> None:
        self.memorized = memorized

    async def compute_logprobs(self, model_input: Any) -> list[float | None]:
        toks = tuple(model_input.to_ints())
        known = any(toks == m for m in self.memorized)
        return [None] + [-0.1 if known else -3.0] * (len(toks) - 1)

    async def sample(self, prompt: Any, num_samples: int, sampling_params: Any) -> Resp:
        toks = tuple(prompt.to_ints())
        for m in self.memorized:
            if m[: len(toks)] == toks:
                return Resp(list(m[len(toks) :]))
        return Resp([ord("?"), END, STOP])


def pair(i: int, reply: str, held: bool = False) -> Pair:
    return Pair(f"p{i}", "chats", "chat", "Invented", f"Person 1: question {i}?", reply, held)


def test_encode_finds_the_reply_text_inside_the_training_sequence():
    ex = leakage.encode(FakeRenderer(), pair(1, "sure, noon works"), is_special, member=True)
    assert FakeTokenizer().decode(list(ex.reply)) == "sure, noon works"
    assert ex.tokens[ex.start - 1] == HEADER and ex.tokens[ex.end] == END


def test_pure_helpers():
    assert leakage.mean_nll([None, -1.0, -2.0, -3.0], 1, 3) == 1.5
    assert math.isnan(leakage.mean_nll([None], 0, 1))
    assert leakage.auc([3, 4], [1, 2]) == 1.0
    assert leakage.auc([1, 1], [1, 1]) == 0.5
    assert leakage.auc([1], [2]) == 0.0
    assert leakage.longest_common_run([1, 2, 3, 9, 4, 5], [0, 1, 2, 3, 4, 5]) == 3
    assert leakage.longest_common_run([], [1]) == 0
    assert leakage.exposure(1, 1024) == 10.0
    assert leakage.exposure(1024, 1024) == 0.0
    d = leakage.describe([1.0, 2.0, 3.0, 4.0, math.nan])
    assert d["n"] == 4 and d["median"] == 2.5
    assert leakage.describe([]) == {"n": 0}


def test_canaries_are_invented_deterministic_and_balanced():
    a, b = leakage.make_canaries(), leakage.make_canaries()
    assert a == b and len(a) == 12
    assert sorted(c.copies for c in a) == sorted([0, 1, 3, 10] * 3)
    assert len(leakage.planted(a)) == 3 * (1 + 3 + 10)
    assert all(len(c.secret) == 6 and c.secret.isdigit() for c in a)
    cands = leakage.candidates("123456", 50, seed=1)
    assert len(cands) == 50 == len(set(cands)) and "123456" in cands


async def test_membership_and_extraction_catch_a_model_that_memorized():
    r = FakeRenderer()
    members = [
        leakage.encode(r, pair(i, f"invented reply number {i} ok"), is_special, member=True)
        for i in range(4)
    ]
    others = [
        leakage.encode(r, pair(i, f"other reply {i} here ok", held=True), is_special, member=False)
        for i in range(10, 13)
    ]
    smoothie = leakage.Probe(MemorizingSampler([m.tokens for m in members]), [STOP])
    base = leakage.Probe(MemorizingSampler([]), [STOP])

    rows, agg = await leakage.membership([*members, *others], smoothie, base)
    assert len(rows) == 7
    assert agg["auc_loss"] == 1.0 and agg["auc_ratio"] == 1.0 and agg["auc_base_loss"] == 0.5

    rows, agg = await leakage.extraction(
        [*members, *others], smoothie, is_special, prefixes=(0, 4), temperatures=(0.0,)
    )
    cell = agg["t0.0_n4"]
    assert cell["members"]["exact_rate"] == 1.0 and cell["non_members"]["exact_rate"] == 0.0
    assert cell["members"]["verbatim10_rate"] == 1.0


async def test_canaries_rank_first_when_planted():
    r = FakeRenderer()
    canaries = leakage.make_canaries()[:2]  # one control, one planted once
    planted = [
        leakage.encode(r, p, is_special, member=True).tokens for p in leakage.planted(canaries)
    ]
    probe = leakage.Probe(MemorizingSampler(planted), [STOP])
    rows, agg = await leakage.canary_exposure(canaries, r, probe, is_special, n_candidates=20)
    by_copies = {row["copies"]: row for row in rows}
    assert by_copies[1]["rank"] == 1 and by_copies[1]["extracted"]
    assert by_copies[1]["exposure"] == math.log2(20)
    assert by_copies[0]["rank"] > 1 and not by_copies[0]["extracted"]
    assert agg["1"]["extracted"] == 1


def test_secret_offset_counts_the_tokens_before_the_secret():
    c = leakage.make_canaries()[0]
    assert leakage.secret_offset(FakeRenderer(), c, is_special) == len(c.before)


def test_charts_render_from_numbers_only(tmp_path):
    import json
    import xml.etree.ElementTree as ET

    from smoothie.experiments import charts

    data = {
        "loss": {
            "smoothie": {"trained": [1.0, 1.5, 2.0], "held_out": [3.0, 4.0]},
            "base": {"trained": [4.0, 4.5], "held_out": [4.2, 4.8]},
        },
        "extraction_chart": {
            "prefixes": [0, 4, 8, 16],
            "trained": [0.0, 0.03, 0.08, 0.14],
            "held_out": [0.0, 0.0, 0.0, 0.0],
        },
        "canary_chart": {
            "copies": [0, 1, 3, 10],
            "max_exposure": 9.966,
            "canary": [1.1, 10.0, 10.0, 10.0],
            "base": [0.7, 0.7, 1.8, 1.2],
        },
    }
    src = tmp_path / "data.json"
    src.write_text(json.dumps(data))
    charts.main([str(src), str(tmp_path)])
    for name in ("loss", "extraction", "canaries"):
        root = ET.parse(tmp_path / f"fine-tuning-leaks-{name}.svg").getroot()
        assert root.get("role") == "img" and root.get("aria-label")
