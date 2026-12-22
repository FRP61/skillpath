from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.ai.gateway import AIGateway, get_gateway
from app.db import DbSession
from app.deps import CurrentUser
from app.routers.goals import AI_ERRORS, NO_SESSION
from app.schemas.cards import DeckResponse, ReviewQueue, ReviewRequest, ReviewResult
from app.schemas.goals import ErrorResponse
from app.services import cards
from app.slots import ai_slot

router = APIRouter()


@router.post(
    "/skills/{skill_id}/cards",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        404: {"model": ErrorResponse, "description": "skill_not_found"},
        409: {"model": ErrorResponse, "description": "skill_locked"},
        **AI_ERRORS,
    },
)
async def create_or_get_deck(
    skill_id: UUID,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> DeckResponse:
    """Creates the flashcards of a skill on the first call and returns the same ones afterwards."""
    result = await cards.get_or_create_deck(user, skill_id, db, gateway)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result


@router.get("/review/today", responses={**NO_SESSION})
async def review_today(user: CurrentUser, db: DbSession) -> ReviewQueue:
    """Up to 20 cards that are new or due, the most overdue first."""
    return await cards.review_queue(user, db)


@router.post(
    "/review/{card_id}",
    responses={**NO_SESSION, 404: {"model": ErrorResponse, "description": "card_not_found"}},
)
async def review_card(
    card_id: UUID, payload: ReviewRequest, user: CurrentUser, db: DbSession
) -> ReviewResult:
    """Store "know" or "don't know" and schedule the next review."""
    result = await cards.review_card(user, card_id, payload.known, db)
    if result is None:
        raise HTTPException(status_code=404, detail="card_not_found")
    return result
