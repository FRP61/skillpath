from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.db import DbSession
from app.deps import SESSION_COOKIE, CurrentUser
from app.routers.goals import NO_SESSION
from app.schemas.goals import ErrorResponse
from app.schemas.progress import ProgressResponse, TodayResponse
from app.services import account, progress

router = APIRouter()


@router.get(
    "/me/progress",
    responses={
        **NO_SESSION,
        400: {"model": ErrorResponse, "description": "invalid_time_zone"},
    },
)
async def get_progress(
    user: CurrentUser, db: DbSession, tz: Annotated[str, Query(max_length=64)] = "UTC"
) -> ProgressResponse:
    """XP, level and streak. `tz` is the student's IANA time zone, e.g. Europe/Kyiv."""
    return await progress.get_progress(user, tz, db)


@router.get(
    "/me/today",
    responses={
        **NO_SESSION,
        400: {"model": ErrorResponse, "description": "invalid_time_zone"},
    },
)
async def get_today(
    user: CurrentUser, db: DbSession, tz: Annotated[str, Query(max_length=64)] = "UTC"
) -> TodayResponse:
    """What to do now: progress, flashcards waiting and the next open skill, in one request."""
    return await progress.get_today(user, tz, db)


@router.delete("/me", status_code=204, responses={**NO_SESSION})
async def delete_account(user: CurrentUser, db: DbSession) -> Response:
    """Erase the student and all their data (goals, progress, answers, cards, practice)."""
    await account.delete_account(user, db)
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE)
    return response
