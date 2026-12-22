"""Nothing secret may be committed (plan E13.5). The scan runs on every file git tracks."""

import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SKIPPED = ("seed/transcripts/", "backend/uv.lock", "backend/tests/test_no_secrets.py")

PATTERNS = {
    "Google API key": re.compile(r"AIza[0-9A-Za-z_-]{35}"),
    "Google API key (new form)": re.compile(r"\bAQ\.[A-Za-z0-9_-]{30,}"),
    "Groq key": re.compile(r"\bgsk_[A-Za-z0-9]{20,}"),
    # OpenAI, OpenRouter (sk-or-v1-), OpenAI projects (sk-proj-), Anthropic (sk-ant-api03-)
    "OpenAI-style key": re.compile(r"\bsk-(?:or-v1-|proj-|ant-[a-z0-9]+-)?[A-Za-z0-9_-]{20,}"),
    "GitHub token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36,}"),
    "private key": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    # a database URL with a password (6+ characters) on a real host name (it has a dot) that is
    # not this machine
    "database URL with a password": re.compile(
        r"postgres(?:ql)?(?:\+\w+)?://[^:/\s]+:[^@\s]{6,}"
        r"@(?!(?:localhost|127\.0\.0\.1)(?:[:/\s]|$))[\w-]+(?:\.[\w-]+)+"
    ),
}


def find_secrets(text: str) -> list[str]:
    return [name for name, pattern in PATTERNS.items() if pattern.search(text)]


def test_the_scan_recognises_each_kind_of_secret():
    # The samples are built here, so this file does not contain a real-looking key itself.
    assert find_secrets("key = " + "AIza" + "x" * 35) == ["Google API key"]
    assert find_secrets("AQ." + "y" * 40) == ["Google API key (new form)"]
    assert find_secrets("gsk_" + "z" * 30) == ["Groq key"]
    assert find_secrets("sk-" + "a" * 30) == ["OpenAI-style key"]
    assert find_secrets("-----BEGIN " + "PRIVATE KEY-----") == ["private key"]
    url = "postgresql+asyncpg://user:" + "p" * 20 + "@ep-host.example.net/db"
    assert find_secrets(url) == ["database URL with a password"]
    assert find_secrets("sk-or-v1-" + "a" * 40) == ["OpenAI-style key"]
    assert find_secrets("sk-proj-" + "b" * 40) == ["OpenAI-style key"]
    assert find_secrets("sk-ant-api03-" + "c" * 40) == ["OpenAI-style key"]
    assert find_secrets("ghp_" + "d" * 36) == ["GitHub token"]
    assert find_secrets("postgresql://u:shortpw1@ep-x.neon.tech/db") == [
        "database URL with a password"
    ]
    assert find_secrets("postgresql://u:longpassword1@localhost.evil.net/db") == [
        "database URL with a password"
    ]


def test_the_scan_leaves_placeholders_and_local_urls_alone():
    assert find_secrets("postgresql+asyncpg://USER:PASSWORD@HOST/DB?ssl=require") == []
    assert find_secrets("postgresql+asyncpg://postgres:postgres@localhost:5432/test") == []
    assert find_secrets("postgresql+asyncpg://localhost/skillpath_test") == []
    assert find_secrets("AIza... or AQ....") == []
    assert find_secrets("export GROQ_API_KEY=gsk_") == []


def tracked_files() -> list[str]:
    if not shutil.which("git") or not (ROOT / ".git").exists():
        pytest.skip("not a git checkout")
    output = subprocess.run(
        ["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True
    ).stdout.decode()
    return [name for name in output.split("\0") if name]


def test_no_environment_file_is_committed():
    # an example file with names only is fine in any folder; a real environment file never is
    committed = [
        n
        for n in tracked_files()
        if Path(n).name.startswith(".env") and Path(n).name != ".env.example"
    ]
    assert committed == []


def test_no_tracked_file_contains_a_secret():
    found, scanned = [], 0
    for name in tracked_files():
        if name.startswith(SKIPPED) or name in SKIPPED:
            continue
        try:
            text = (ROOT / name).read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue  # binary or missing
        scanned += 1
        found += [f"{name}: {kind}" for kind in find_secrets(text)]
    assert scanned > 50, "the scan looked at too few files to mean anything"
    assert found == [], "secrets in tracked files:\n" + "\n".join(found)


def test_the_example_environment_file_holds_names_only():
    example = ROOT / ".env.example"
    filled = []
    for line in example.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.lstrip().startswith("#") and "=" in line:
            name, _, value = line.partition("=")
            if value.strip():
                filled.append(name)
    assert filled == [], f".env.example must not hold values, but these do: {filled}"
