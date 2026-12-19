import os
import socket
from pathlib import Path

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
