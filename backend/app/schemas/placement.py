from uuid import UUID

from pydantic import BaseModel, Field


class PlacementQuestionView(BaseModel):
    skill_id: UUID
    skill_name: str
    prompt: str
    options: list[str]


class PlacementView(BaseModel):
    placement_id: UUID
    submitted: bool
    questions: list[PlacementQuestionView]
    skipped_skill_ids: list[UUID]


class PlacementAnswers(BaseModel):
    answers: list[int] = Field(max_length=12)  # one choice per question, in order


class PlacementResult(BaseModel):
    skipped_skill_ids: list[UUID]  # now done without a quiz
    unlocked_skill_ids: list[UUID]
