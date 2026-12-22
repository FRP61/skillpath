from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, StringConstraints

from app.models.goal import Level
from app.models.skill import SkillStatus


class ErrorResponse(BaseModel):
    detail: str


class GoalCreate(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]
    level: Level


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
