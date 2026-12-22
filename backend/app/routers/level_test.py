from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.ai.gateway import AIGateway, get_gateway
from app.db import DbSession
from app.deps import CurrentUser
from app.routers.goals import AI_ERRORS, NO_SESSION
from app.schemas.goals import ErrorResponse
from app.schemas.level_test import (
    LevelTestAnswers,
    LevelTestCreate,
    LevelTestResult,
    LevelTestView,
)
from app.services import level_test
from app.slots import ai_slot

router = APIRouter()


@router.post(
    "/level-tests",
    dependencies=[Depends(ai_slot)],
    responses={**NO_SESSION, **AI_ERRORS},
)
async def create_or_get_level_test(
    payload: LevelTestCreate,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> LevelTestView:
    """Eight questions on a goal. An unanswered test is returned again. Answers are not sent."""
    return await level_test.get_or_create(user, payload.text, db, gateway)


@router.post(
    "/level-tests/{test_id}/submit",
    responses={
        **NO_SESSION,
        400: {"model": ErrorResponse, "description": "invalid_answer"},
        404: {"model": ErrorResponse, "description": "level_test_not_found"},
        409: {"model": ErrorResponse, "description": "already_submitted"},
    },
)
async def submit_level_test(
    test_id: UUID, payload: LevelTestAnswers, user: CurrentUser, db: DbSession
) -> LevelTestResult:
    """The level the answers show. The map itself is still made by `POST /goals`."""
    result = await level_test.submit(user, test_id, payload.answers, db)
    if result is None:
        raise HTTPException(status_code=404, detail="level_test_not_found")
    return result
