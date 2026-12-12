import os
from pathlib import Path

import pytest

from smoothie import dotenv


def test_load(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    for name in ("SMOOTHIE_T1", "SMOOTHIE_T2", "SMOOTHIE_T3", "SMOOTHIE_T4"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("SMOOTHIE_T4", "from-shell")
    env = tmp_path / ".env"
    env.write_text(
        '# comment\n\nSMOOTHIE_T1=plain\nexport SMOOTHIE_T2="quoted value"\n'
        "SMOOTHIE_T3='single'\nSMOOTHIE_T4=from-file\nnot a line\n"
    )
    assert dotenv.load(env) == ["SMOOTHIE_T1", "SMOOTHIE_T2", "SMOOTHIE_T3"]
    assert os.environ["SMOOTHIE_T1"] == "plain"
    assert os.environ["SMOOTHIE_T2"] == "quoted value"
    assert os.environ["SMOOTHIE_T3"] == "single"
    assert os.environ["SMOOTHIE_T4"] == "from-shell"


def test_missing_file(tmp_path: Path):
    assert dotenv.load(tmp_path / "nope") == []


def test_load_nearest_walks_up_to_repo_root(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    for name in ("SMOOTHIE_N1", "SMOOTHIE_N2", "SMOOTHIE_N3"):
        monkeypatch.delenv(name, raising=False)
    (tmp_path / ".env").write_text("SMOOTHIE_N3=outside\n")
    repo = tmp_path / "repo"
    (repo / ".git").mkdir(parents=True)
    (repo / ".env").write_text("SMOOTHIE_N1=root\nSMOOTHIE_N2=root\n")
    engine = repo / "engine"
    engine.mkdir()
    (engine / ".env").write_text("SMOOTHIE_N2=engine\n")
    dotenv.load_nearest(engine)
    assert os.environ["SMOOTHIE_N1"] == "root"
    assert os.environ["SMOOTHIE_N2"] == "engine"
    assert "SMOOTHIE_N3" not in os.environ
