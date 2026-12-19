from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.db import DbSession
from app.repositories.users import UsersRepo


async def _count_users(engine, user_id: str) -> int:
    async with engine.connect() as connection:
        result = await connection.execute(
            text("select count(*) from users where id = :id"), {"id": user_id}
        )
        return result.scalar_one()


def _app(monkeypatch, engine, fail: bool) -> FastAPI:
    monkeypatch.setattr("app.db.get_engine", lambda: engine)
    app = FastAPI()
    created: list[str] = []

    @app.post("/users")
    async def create_user(session: DbSession):
        user = await UsersRepo(session).create()
        created.append(str(user.id))
        if fail:
            raise RuntimeError("boom")
        return {"id": str(user.id)}

    app.state.created = created
    return app


async def test_get_db_commits_when_the_request_succeeds(engine, monkeypatch):
    app = _app(monkeypatch, engine, fail=False)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/users")
    user_id = response.json()["id"]
    try:
        assert await _count_users(engine, user_id) == 1
    finally:
        async with engine.begin() as connection:  # keep the shared test database clean
            await connection.execute(text("delete from users where id = :id"), {"id": user_id})


async def test_get_db_rolls_back_when_the_request_fails(engine, monkeypatch):
    app = _app(monkeypatch, engine, fail=True)
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post("/users")
    assert response.status_code == 500
    assert await _count_users(engine, app.state.created[0]) == 0
