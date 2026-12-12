"""Base sets of human writing that sit under the user's own data.

Downloaded on first use into Smoothie's cache, never into the repo, and
checked against pinned hashes.
"""

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

import httpx

from smoothie.pairs import Pair
from smoothie.paths import cache


@dataclass(frozen=True)
class SeedFile:
    url: str
    sha256: str
    held_out: bool


@dataclass(frozen=True)
class SeedSet:
    id: str
    label: str
    credit: str
    license: str
    homepage: str
    writers: int
    files: tuple[SeedFile, ...]


_POSEL_REV = "e31c49de50777fc188d217996922206bbc128463"
_POSEL_BASE = (
    f"https://huggingface.co/datasets/poseljacob/tweet-human-vs-ai-v5/resolve/{_POSEL_REV}"
)

POSEL_TWEETS = SeedSet(
    id="posel-tweets-v5",
    label="Human writing base",
    credit="Jacob Posel, tweet-human-vs-ai-v5",
    license="MIT",
    homepage="https://huggingface.co/datasets/poseljacob/tweet-human-vs-ai-v5",
    writers=64,
    files=(
        SeedFile(
            f"{_POSEL_BASE}/writer_train_v5.jsonl",
            "af2eef1ab0c61f60977d0b1184fa28e09fe8874b6c04527fc221c4a38a54ad5d",
            held_out=False,
        ),
        SeedFile(
            f"{_POSEL_BASE}/writer_eval_v5.jsonl",
            "e4ff30a2ac37f0e04bb958ff78773bb6ad558beb8a41d4ec7099389daa01f4c4",
            held_out=True,
        ),
    ),
)


class SeedError(Exception):
    pass


def _fetch(file: SeedFile, folder: Path, client: httpx.Client) -> Path:
    path = folder / file.url.rsplit("/", 1)[-1]
    if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == file.sha256:
        return path
    resp = client.get(file.url, follow_redirects=True, timeout=60)
    resp.raise_for_status()
    if hashlib.sha256(resp.content).hexdigest() != file.sha256:
        raise SeedError(f"{file.url} changed upstream; its hash no longer matches.")
    path.write_bytes(resp.content)
    return path


def load(seed: SeedSet = POSEL_TWEETS, client: httpx.Client | None = None) -> list[Pair]:
    folder = cache() / "seeds" / seed.id
    folder.mkdir(parents=True, exist_ok=True)
    own_client = client is None
    http = client or httpx.Client()
    try:
        pairs: list[Pair] = []
        for file in seed.files:
            for line in _fetch(file, folder, http).read_text(encoding="utf-8").splitlines():
                if line.strip():
                    rec = json.loads(line)
                    pairs.append(
                        Pair(
                            id=f"{seed.id}-{rec['id']}",
                            source="base",
                            mode="spark",
                            label=seed.label,
                            prompt=rec["prompt"],
                            target=rec["target_tweet"],
                            held_out=file.held_out,
                        )
                    )
        return pairs
    finally:
        if own_client:
            http.close()
