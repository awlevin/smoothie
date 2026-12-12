import hashlib
import json
from pathlib import Path

import httpx
import pytest

from smoothie import seed
from smoothie.seed import SeedError, SeedFile, SeedSet


def fake_set(lines: list[dict], held_out: bool = False) -> tuple[SeedSet, bytes]:
    body = "\n".join(json.dumps(x) for x in lines).encode()
    f = SeedFile("https://example.test/train.jsonl", hashlib.sha256(body).hexdigest(), held_out)
    return SeedSet("fake", "Base", "Invented", "MIT", "https://example.test", 3, (f,)), body


RECS = [
    {
        "id": "a1",
        "prompt": "Spark: rain all week, bike anyway",
        "target_tweet": "biked in the rain again. soaked. worth it",
    }
]


@pytest.fixture(autouse=True)
def home(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("SMOOTHIE_HOME", str(tmp_path))


def test_load_converts_records():
    s, body = fake_set(RECS)
    client = httpx.Client(
        transport=httpx.MockTransport(lambda _: httpx.Response(200, content=body))
    )
    (p,) = seed.load(s, client)
    assert (p.source, p.mode, p.prompt, p.target, p.held_out) == (
        "base",
        "spark",
        RECS[0]["prompt"],
        RECS[0]["target_tweet"],
        False,
    )


def test_hash_mismatch_is_refused():
    s, _ = fake_set(RECS)
    client = httpx.Client(
        transport=httpx.MockTransport(lambda _: httpx.Response(200, content=b"tampered"))
    )
    with pytest.raises(SeedError):
        seed.load(s, client)


def test_cached_file_skips_network():
    s, body = fake_set(RECS)
    ok = httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(200, content=body)))
    seed.load(s, ok)
    offline = httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(500)))
    assert len(seed.load(s, offline)) == 1
