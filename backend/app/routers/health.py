import asyncio
import time
from typing import Literal

from fastapi import APIRouter, Response
from pydantic import BaseModel
from sqlalchemy import text

from app import db
from app.ai.gateway import ai_is_configured
from app.config import get_settings

router = APIRouter()

DATABASE_TIMEOUT_SECONDS = (
    4  # shorter than a platform health check, so we answer before it gives up
)
CACHE_SECONDS = 5  # polling must not keep a sleeping Neon database awake or use up the pool


class HealthResponse(BaseModel):
    status: Literal["ok"]


class ReadyResponse(BaseModel):
    status: Literal["ok", "database_unavailable"]
    # "cache_only": no usable AI provider is configured, so only answers already in the cache are
    # served (the demo mode); the frontend can show a notice. "live" means configured, not healthy.
    ai: Literal["live", "cache_only"]


_cache: tuple[float, bool] | None = None  # when it was checked, and whether the database answered


def reset_cache() -> None:
    global _cache
    _cache = None


async def _ping_database() -> None:
    async with db.get_engine().connect() as connection:
        await connection.execute(text("select 1"))


@router.get("/health")
async def health() -> HealthResponse:
    """The server is up. No database call: a platform may poll this often."""
    return HealthResponse(status="ok")


@router.get("/ready", responses={503: {"model": ReadyResponse}})
async def ready(response: Response) -> ReadyResponse:
    """Ready only when the database answers; the result is reused for a few seconds."""
    global _cache
    now = time.monotonic()
    if _cache is None or now - _cache[0] > CACHE_SECONDS:
        try:
            await asyncio.wait_for(_ping_database(), DATABASE_TIMEOUT_SECONDS)
            _cache = (now, True)
        except Exception:  # any failure, including a timeout, means "not ready"
            _cache = (now, False)
    ai = "live" if ai_is_configured(get_settings()) else "cache_only"
    if not _cache[1]:
        response.status_code = 503
        return ReadyResponse(status="database_unavailable", ai=ai)
    return ReadyResponse(status="ok", ai=ai)
