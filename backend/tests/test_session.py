from uuid import UUID, uuid4

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.deps import CurrentUser
from tests.helpers import start_session


@pytest_asyncio.fixture
async def api(app):
    @app.get("/_me")
    async def me(user: CurrentUser):
        return {"user_id": str(user.id)}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client


async def test_post_session_sets_signed_httponly_cookie(api, created_users):
    response = await start_session(api, created_users)

    assert response.status_code == 200
    UUID(response.json()["user_id"])
    cookie = response.headers["set-cookie"]
    assert cookie.startswith("sid=")
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    assert response.json()["user_id"] in cookie


async def test_current_user_returns_the_user_of_a_valid_cookie(api, created_users):
    user_id = (await start_session(api, created_users)).json()["user_id"]

    response = await api.get("/_me")

    assert response.status_code == 200
    assert response.json() == {"user_id": user_id}


async def test_current_user_401_without_cookie(api, created_users):
    response = await api.get("/_me")

    assert response.status_code == 401
    assert response.json() == {"detail": "session_required"}


async def test_current_user_401_for_tampered_cookie(api, created_users):
    api.cookies.set("sid", f"{uuid4()}.{'0' * 64}")

    response = await api.get("/_me")

    assert response.status_code == 401
    assert response.json() == {"detail": "session_required"}


async def test_current_user_401_when_user_deleted(api, engine, created_users):
    user_id = (await start_session(api, created_users)).json()["user_id"]
    async with engine.begin() as connection:
        await connection.execute(text("delete from users where id = :id"), {"id": user_id})

    response = await api.get("/_me")

    assert response.status_code == 401
    assert response.json() == {"detail": "session_required"}


async def test_session_cookie_is_secure_behind_an_https_proxy_and_not_over_plain_http(
    api, created_users
):
    plain = await start_session(api, created_users)
    assert "Secure" not in plain.headers["set-cookie"]

    proxied = await api.post("/session", headers={"X-Forwarded-Proto": "https"})
    created_users.append(proxied.json()["user_id"])

    assert "Secure" in proxied.headers["set-cookie"]


async def test_the_forwarded_protocol_is_compared_ignoring_case_and_lists(api, created_users):
    response = await api.post("/session", headers={"X-Forwarded-Proto": "HTTPS, http"})
    created_users.append(response.json()["user_id"])
    assert "Secure" in response.headers["set-cookie"]
