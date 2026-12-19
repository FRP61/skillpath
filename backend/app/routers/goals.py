from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.ai.gateway import AIGateway, get_gateway
from app.db import DbSession
from app.deps import CurrentUser
from app.schemas.goals import ErrorResponse, GoalCreate, GoalCreated, RoadmapResponse
from app.services import roadmap

router = APIRouter()

NO_SESSION = {401: {"model": ErrorResponse, "description": "session_required"}}


@router.post(
    "/goals",
    status_code=201,
    responses={
        **NO_SESSION,
        502: {"model": ErrorResponse, "description": "ai_invalid_output"},
        503: {
            "model": ErrorResponse,
            "description": "ai_unavailable",
            "headers": {
                "Retry-After": {"description": "Seconds to wait", "schema": {"type": "integer"}}
            },
        },
    },
)
async def create_goal(
    payload: GoalCreate,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> GoalCreated:
    return GoalCreated(goal_id=await roadmap.create_goal(user, payload, db, gateway))


@router.get(
    "/goals/{goal_id}/roadmap",
    responses={**NO_SESSION, 404: {"model": ErrorResponse, "description": "goal_not_found"}},
)
async def get_roadmap(goal_id: UUID, user: CurrentUser, db: DbSession) -> RoadmapResponse:
    result = await roadmap.get_roadmap(user, goal_id, db)
    if result is None:
        raise HTTPException(status_code=404, detail="goal_not_found")
    return result
