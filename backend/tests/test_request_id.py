import logging
import re
import subprocess
import sys

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app.db import make_engine
from app.request_id import current_request_id
from tests.conftest import BACKEND_DIR

HEX = re.compile(r"^[0-9a-f]{32}$")


async def test_every_response_carries_a_request_id(api):
    response = await api.get("/health")
    assert HEX.fullmatch(response.headers["x-request-id"])


async def test_a_sane_request_id_from_the_caller_is_kept(api):
    response = await api.get("/health", headers={"X-Request-ID": "frontend-12345678"})
    assert response.headers["x-request-id"] == "frontend-12345678"


async def test_a_malformed_request_id_is_replaced_not_echoed(api):
    for bad in ("short", "x" * 200, "has space and <script>", "line\\nbreak-0000"):
        try:
            response = await api.get("/health", headers={"X-Request-ID": bad})
        except Exception:  # a header the client library itself refuses
            continue
        assert HEX.fullmatch(response.headers["x-request-id"])


async def test_each_request_is_logged_with_its_id_status_and_time(api, caplog):
    with caplog.at_level(logging.INFO, logger="app.request"):
        response = await api.get("/health", headers={"X-Request-ID": "trace-me-12345678"})

    line = next(r.getMessage() for r in caplog.records if r.name == "app.request")
    assert "GET /health -> 200" in line and "request_id=trace-me-12345678" in line
    assert response.status_code == 200


async def test_errors_are_logged_with_their_status_and_keep_the_id_header(api, caplog):
    with caplog.at_level(logging.INFO, logger="app.request"):
        response = await api.post(
            "/goals", json={"text": "x y z", "level": "beginner"}
        )  # no session

    assert response.status_code == 401 and response.headers["x-request-id"]
    assert any("POST /goals -> 401" in r.getMessage() for r in caplog.records)


async def test_the_id_is_available_to_code_handling_the_request(app, api):
    seen = []

    @app.get("/_whoami")
    async def whoami():
        seen.append(current_request_id())
        return {}

    response = await api.get("/_whoami")

    assert seen == [response.headers["x-request-id"]]


async def test_browsers_may_read_the_header_across_origins(api):
    response = await api.options(
        "/health",
        headers={"Origin": "http://allowed.test", "Access-Control-Request-Method": "GET"},
    )
    assert response.headers["access-control-allow-origin"] == "http://allowed.test"
    actual = await api.get("/health", headers={"Origin": "http://allowed.test"})
    assert "x-request-id" in actual.headers["access-control-expose-headers"].lower()


def test_outside_a_request_there_is_no_id():
    assert current_request_id() == "-"


async def test_a_newline_in_the_path_cannot_forge_a_second_log_line(api, caplog):
    with caplog.at_level(logging.INFO, logger="app.request"):
        await api.get("/x%0AGET /admin -> 200 request_id=evil")

    lines = [r.getMessage() for r in caplog.records if r.name == "app.request"]
    assert len(lines) == 1 and "\n" not in lines[0]


async def test_an_unhandled_error_is_a_json_500_with_the_id_cors_and_a_traceback_in_the_log(
    app, api, caplog
):
    @app.get("/_boom")
    async def boom():
        raise RuntimeError("something broke")

    with caplog.at_level(logging.ERROR):
        response = await api.get(
            "/_boom", headers={"Origin": "http://allowed.test", "X-Request-ID": "boom-id-12345678"}
        )

    assert response.status_code == 500
    assert response.json() == {"detail": "internal_error"}
    assert response.headers["x-request-id"] == "boom-id-12345678"
    assert response.headers["access-control-allow-origin"] == "http://allowed.test"
    failure = next(r for r in caplog.records if r.exc_info)
    assert "request_id=boom-id-12345678" in failure.getMessage()


def test_the_running_app_writes_its_request_lines():
    # A fresh interpreter: under pytest the log handlers are already there.
    code = "import app.main, logging; logging.getLogger('app.request').info('line-marker')"
    result = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, cwd=BACKEND_DIR, check=True
    )
    assert "line-marker" in result.stderr


async def test_a_failed_query_does_not_show_its_values(engine):
    safe = make_engine(engine.url.render_as_string(hide_password=False))
    try:
        with pytest.raises(DBAPIError) as failed:
            async with safe.connect() as connection:
                await connection.execute(
                    text("select cast(:v as text) from no_such_table"), {"v": "my secret goal"}
                )
    finally:
        await safe.dispose()
    assert "my secret goal" not in str(failed.value)


async def test_a_database_error_is_logged_without_the_text_of_the_database(app, api, caplog):
    @app.get("/_db_boom")
    async def db_boom():
        cause = Exception("Failing row contains (my secret goal)")
        raise DBAPIError("insert into goals", {}, cause)

    with caplog.at_level(logging.ERROR):
        response = await api.get("/_db_boom")

    assert response.status_code == 500
    assert "database error" in caplog.text and "db_boom" in caplog.text
    assert "my secret goal" not in caplog.text
