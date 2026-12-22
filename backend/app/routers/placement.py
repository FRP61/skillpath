from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.ai.gateway import AIGateway, get_gateway
from app.db import DbSession
from app.deps import CurrentUser
from app.routers.goals import AI_ERRORS, NO_SESSION
from app.schemas.goals import ErrorResponse
from app.schemas.placement import PlacementAnswers, PlacementResult, PlacementView
from app.services import placement
from app.slots import ai_slot

router = APIRouter()


@router.post(
    "/goals/{goal_id}/placement",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        404: {"model": ErrorResponse, "description": "goal_not_found"},
        409: {"model": ErrorResponse, "description": "nothing_to_place"},
        **AI_ERRORS,
    },
)
async def create_or_get_placement(
    goal_id: UUID,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> PlacementView:
    """A short test of the first skills of a goal, made once. Answers are not sent."""
    result = await placement.get_or_create(user, goal_id, db, gateway)
    if result is None:
        raise HTTPException(status_code=404, detail="goal_not_found")
    return result


@router.post(
    "/placements/{placement_id}/submit",
    responses={
        **NO_SESSION,
        400: {"model": ErrorResponse, "description": "invalid_answer"},
        404: {"model": ErrorResponse, "description": "placement_not_found"},
        409: {"model": ErrorResponse, "description": "already_submitted"},
    },
)
async def submit_placement(
    placement_id: UUID, payload: PlacementAnswers, user: CurrentUser, db: DbSession
) -> PlacementResult:
    """Skills with both answers right are marked done without a quiz. No XP."""
    result = await placement.submit(user, placement_id, payload.answers, db)
    if result is None:
        raise HTTPException(status_code=404, detail="placement_not_found")
    return result
