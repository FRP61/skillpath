import logging
import re
import time
import traceback
from contextvars import ContextVar
from uuid import uuid4

from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = logging.getLogger("app.request")

# A caller may send its own id so a frontend error can be matched to a server log line.
# Anything that is not a plain token is replaced, so a header cannot inject text into the log.
VALID = re.compile(r"^[A-Za-z0-9._-]{8,64}$")
_request_id: ContextVar[str] = ContextVar("request_id", default="-")


def current_request_id() -> str:
    return _request_id.get()


class RequestIdMiddleware:
    """Gives every request an id: a response header, and a log line with status and time."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        incoming = dict(scope["headers"]).get(b"x-request-id", b"").decode("latin-1")
        request_id = incoming if VALID.fullmatch(incoming) else uuid4().hex
        token = _request_id.set(request_id)
        status = 500  # what the caller sees if the app fails before it answers
        started = time.monotonic()

        async def send_with_id(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                MutableHeaders(scope=message)["X-Request-ID"] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        finally:
            logger.info(
                "%s %s -> %s in %.0f ms request_id=%s",
                scope["method"],
                _loggable(scope["path"]),
                status,
                (time.monotonic() - started) * 1000,
                request_id,
            )
            _request_id.reset(token)


def _loggable(path: str) -> str:
    """The path as it may be written to the log."""
    if path.startswith("/passports/"):
        return "/passports/***"  # the token is the only key to a public page
    # the path is decoded: escape it so a %0A cannot forge a second log line
    return path.encode("unicode_escape").decode("ascii")


def _log_unhandled(error: Exception) -> None:
    if not isinstance(error, DBAPIError):
        logger.exception("unhandled error request_id=%s", current_request_id())
        return
    # The database's message can quote a whole row (a goal, an answer): log where, not what.
    logger.error(
        "database error %s sqlstate=%s request_id=%s\n%s",
        type(error.orig).__name__,
        getattr(error.orig, "sqlstate", None),
        current_request_id(),
        "".join(traceback.format_tb(error.__traceback__)),
    )


class UnhandledErrorMiddleware:
    """Turns an unhandled exception into a JSON 500 inside the CORS and request-id layers, so
    the browser can read it and it carries the request id. The traceback goes to the log."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def tracking_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception as error:
            _log_unhandled(error)
            if started:  # an answer was already begun and cannot be changed
                raise
            await JSONResponse({"detail": "internal_error"}, status_code=500)(scope, receive, send)
