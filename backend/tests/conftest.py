import os
import socket
from pathlib import Path
from uuid import uuid4

import pytest
import pytest_asyncio
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

# Settings are read from the environment; tests must not depend on a real .env.
os.environ["DATABASE_URL"] = "postgresql+asyncpg://test:test@localhost/test"
os.environ["CORS_ORIGINS"] = "http://allowed.test"
os.environ["SESSION_SECRET"] = "test-secret-test-secret"
# Tests never call a real AI provider, whatever the developer .env has (litellm loads .env itself).
for name in (
    "AI_MODELS",
    "GEMINI_API_KEY",
    "GROQ_API_KEY",
    "OPENROUTER_API_KEY",
    "YOUTUBE_API_KEY",
):
    os.environ[name] = ""

BACKEND_DIR = Path(__file__).resolve().parents[1]

# shortcut: some home networks have broken IPv6 and asyncpg then waits for every
# IPv6 address to time out. Tests only use IPv4. Drop this if the network is fixed.
_real_getaddrinfo = socket.getaddrinfo


def _ipv4_only(*args, **kwargs):
    return [r for r in _real_getaddrinfo(*args, **kwargs) if r[0] == socket.AF_INET]


socket.getaddrinfo = _ipv4_only


def _test_database_url() -> str:
    url = os.environ.get("DATABASE_URL_TEST") or dotenv_values(BACKEND_DIR.parent / ".env").get(
        "DATABASE_URL_TEST"
    )
    if not url:
        pytest.fail("DATABASE_URL_TEST is not set (environment or repo-root .env)")
    return url


def _upgrade_to_head(connection) -> None:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    config.attributes["connection"] = connection
    command.upgrade(config, "head")


@pytest_asyncio.fixture(scope="session")
async def engine():
    engine = create_async_engine(_test_database_url())
    async with engine.begin() as connection:
        await connection.run_sync(_upgrade_to_head)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def session(engine):
    # Everything a test writes is rolled back, so tests never leave data behind.
    async with engine.connect() as connection:
        transaction = await connection.begin()
        async with AsyncSession(
            bind=connection, join_transaction_mode="create_savepoint", expire_on_commit=False
        ) as session:
            yield session
        await transaction.rollback()


@pytest_asyncio.fixture
async def created_users(engine):
    """Ids of users made by a test; they are deleted afterwards (goals and skills cascade)."""
    ids: list[str] = []
    yield ids
    async with engine.begin() as connection:
        for user_id in ids:
            await connection.execute(text("delete from users where id = :id"), {"id": user_id})


@pytest.fixture
def app(engine, monkeypatch):
    from app.main import create_app

    monkeypatch.setattr("app.db.get_engine", lambda: engine)
    return create_app()


@pytest_asyncio.fixture
async def api(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client


@pytest_asyncio.fixture
async def videos(engine):
    """A committed source with four videos; removed afterwards (videos cascade from the source).

    Candidate order is: with transcript first, then by title: T1, T2 (transcripts), then T3, T4.
    The fifth video is not embeddable and must never be offered.
    """
    key = f"test-{uuid4().hex[:8]}"
    async with engine.connect() as connection:
        others = (await connection.execute(text("select count(*) from videos"))).scalar_one()
    if others:  # candidate numbers depend on the table holding only our videos
        pytest.fail("the test database must hold no other videos; remove them and rerun")
    async with engine.begin() as connection:
        source_id = (
            await connection.execute(
                text(
                    "insert into sources (id, key, name, licence, url) values "
                    "(gen_random_uuid(), :key, 'Test Course', 'CC BY 4.0', 'https://example.org') "
                    "returning id"
                ),
                {"key": key},
            )
        ).scalar_one()
        ids = {}
        for i, (title, embeddable, transcript) in enumerate(
            [
                ("T1", True, True),
                ("T2", True, True),
                ("T3", True, False),
                ("T4", True, False),
                ("Hidden", False, True),
            ]
        ):
            video_id = (
                await connection.execute(
                    text(
                        "insert into videos "
                        "(id, source_id, youtube_id, title, duration_seconds, embeddable) "
                        "values (gen_random_uuid(), :s, :y, :t, 600, :e) returning id"
                    ),
                    {"s": source_id, "y": f"{key[-8:]}{i:03d}", "t": title, "e": embeddable},
                )
            ).scalar_one()
            ids[title] = str(video_id)
            if transcript:
                await connection.execute(
                    text("insert into transcript_segments values (:v, 0, 0, 10, 'hello')"),
                    {"v": video_id},
                )
    yield ids
    async with engine.begin() as connection:
        await connection.execute(text("delete from sources where id = :id"), {"id": source_id})


@pytest.fixture(autouse=True)
def options_in_sorted_order(monkeypatch):
    """The server mixes options at random; tests need to know where the right one lands."""
    monkeypatch.setattr("app.ai.outputs.shuffle", list.sort)


@pytest.fixture
def gateway(app):
    from app.ai.gateway import get_gateway
    from tests.helpers import ScriptedGateway

    def make(*answers):
        fake = ScriptedGateway(*answers)
        app.dependency_overrides[get_gateway] = lambda: fake
        return fake

    return make


@pytest.fixture
async def lesson(api, engine, videos, gateway, created_users):
    """A skill whose chosen video T1 has TRANSCRIPT. Returns the skill id."""
    gateway()  # a roadmap needs a fake AI before the test installs its own answers
    from tests.helpers import skill_id_of

    skill_id = await skill_id_of(api, created_users)
    from tests.helpers import set_transcript

    await set_transcript(engine, videos["T1"])
    await api.put(f"/skills/{skill_id}/video", json={"video_id": videos["T1"]})
    return skill_id
