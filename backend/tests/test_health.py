from fastapi.testclient import TestClient

from app.main import create_app


def test_health_returns_ok():
    response = TestClient(create_app()).get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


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
