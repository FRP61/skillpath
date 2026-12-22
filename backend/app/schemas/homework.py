from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, StringConstraints


class HomeworkView(BaseModel):
    id: UUID
    skill_id: UUID
    title: str
    task: str
    steps: list[str]
    criteria: list[str]
    minutes: int
    hint: str
    practice_done: bool
    attempts: int


class SubmitRequest(BaseModel):
    kind: Literal["text", "code"]
    content: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=20, max_length=4000)
    ]


class CriterionResult(BaseModel):
    criterion: str
    met: bool
    comment: str


class ReviewResponse(BaseModel):
    passed: bool
    criteria: list[CriterionResult]
    summary: str
    next_step: str
    xp_earned: int
