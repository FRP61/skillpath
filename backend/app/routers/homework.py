from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.ai.gateway import AIGateway, get_gateway
from app.db import DbSession
from app.deps import CurrentUser
from app.routers.goals import AI_ERRORS, NO_SESSION
from app.schemas.goals import ErrorResponse
from app.schemas.homework import HomeworkView, ReviewResponse, SubmitRequest
from app.services import homework
from app.slots import ai_slot

router = APIRouter()


@router.post(
    "/skills/{skill_id}/homework",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        404: {"model": ErrorResponse, "description": "skill_not_found"},
        409: {"model": ErrorResponse, "description": "skill_locked"},
        **AI_ERRORS,
    },
)
async def create_or_get_homework(
    skill_id: UUID,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> HomeworkView:
    """Creates the practice task of a skill on the first call and returns the same one after."""
    result = await homework.get_or_create_homework(user, skill_id, db, gateway)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result


@router.post(
    "/homework/{homework_id}/submit",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        404: {"model": ErrorResponse, "description": "homework_not_found"},
        **AI_ERRORS,
    },
)
async def submit_homework(
    homework_id: UUID,
    payload: SubmitRequest,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> ReviewResponse:
    """The AI reviews the answer against each criterion. The first pass pays XP once."""
    result = await homework.submit(user, homework_id, payload.kind, payload.content, db, gateway)
    if result is None:
        raise HTTPException(status_code=404, detail="homework_not_found")
    return result
