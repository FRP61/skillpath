from fastapi.testclient import TestClient

from app.main import create_app


async def test_health_answers_at_once_without_touching_the_database(api, monkeypatch):
    def no_database():
        raise AssertionError("/health must not use the database")

    monkeypatch.setattr("app.db.get_engine", no_database)

    response = await api.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_ready_is_ok_when_the_database_answers(api):
    from app.routers import health

    health.reset_cache()
    response = await api.get("/ready")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


async def test_ready_is_503_when_the_database_is_unreachable(api, monkeypatch):
    from sqlalchemy.ext.asyncio import create_async_engine

    from app.routers import health

    health.reset_cache()
    broken = create_async_engine(
        "postgresql+asyncpg://nobody:nothing@127.0.0.1:1/none", connect_args={"timeout": 1}
    )
    monkeypatch.setattr("app.db.get_engine", lambda: broken)

    response = await api.get("/ready")

    assert response.status_code == 503
    assert response.json() == {"status": "database_unavailable", "ai": "cache_only"}
    await broken.dispose()


async def test_ready_gives_up_after_the_timeout_instead_of_waiting_for_a_sleeping_database(
    api, monkeypatch
):
    import asyncio

    from app.routers import health

    health.reset_cache()

    async def never_answers():
        await asyncio.sleep(30)

    monkeypatch.setattr(health, "_ping_database", never_answers)
    monkeypatch.setattr(health, "DATABASE_TIMEOUT_SECONDS", 0.2)

    response = await api.get("/ready")

    assert response.status_code == 503


async def test_ready_checks_the_database_at_most_once_per_cache_window(api, monkeypatch):
    from app.routers import health

    health.reset_cache()
    pings = []

    async def counted_ping():
        pings.append(1)

    monkeypatch.setattr(health, "_ping_database", counted_ping)

    for _ in range(5):
        assert (await api.get("/ready")).status_code == 200

    assert len(pings) == 1


def test_cors_allows_only_configured_origin():
    client = TestClient(create_app())

    def preflight(origin: str):
        return client.options(
            "/health",
            headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
        )

    allowed = preflight("http://allowed.test")
    assert allowed.headers["access-control-allow-origin"] == "http://allowed.test"
    assert allowed.headers["access-control-allow-credentials"] == "true"
    assert "access-control-allow-origin" not in preflight("http://other.test").headers


async def test_ready_says_whether_ai_is_live_or_only_the_cache_is_served(api, monkeypatch):
    from app.routers import health

    health.reset_cache()
    # the test environment blanks every provider key
    assert (await api.get("/ready")).json()["ai"] == "cache_only"

    monkeypatch.setattr(health, "ai_is_configured", lambda settings: True)
    assert (await api.get("/ready")).json()["ai"] == "live"
