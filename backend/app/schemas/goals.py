from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, StringConstraints, field_validator

from app.models.goal import Level
from app.models.skill import SkillStatus


class ErrorResponse(BaseModel):
    detail: str


GoalText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]


class GoalCreate(BaseModel):
    text: GoalText
    level: Level
    # A job or internship posting: the map then follows the skills it asks for.
    job_posting: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=40, max_length=4000)]
        | None
    ) = None

    @field_validator("job_posting", mode="before")
    @classmethod
    def blank_is_none(cls, value: object) -> object:
        return None if isinstance(value, str) and not value.strip() else value


class GoalCreated(BaseModel):
    goal_id: UUID


class RoadmapSkillDTO(BaseModel):
    id: UUID
    name: str
    description: str
    status: SkillStatus
    requires: list[UUID]
    practice_done: bool  # a reviewed practice task of this skill was passed


class RoadmapResponse(BaseModel):
    goal_id: UUID
    goal: str
    skills: list[RoadmapSkillDTO]
