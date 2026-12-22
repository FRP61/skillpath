from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, Field


class CardView(BaseModel):
    id: UUID
    front: str
    back: str


class DeckResponse(BaseModel):
    skill_id: UUID
    cards: list[CardView]


class ReviewCard(CardView):
    skill_name: str


class ReviewQueue(BaseModel):
    cards: list[ReviewCard]
    due_count: int  # all cards waiting, not only those in `cards`


class ReviewRequest(BaseModel):
    known: bool


class ReviewResult(BaseModel):
    box: Annotated[int, Field(ge=0, le=4)]
    due_at: datetime
