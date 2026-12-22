from uuid import UUID

from pydantic import BaseModel, Field

from app.models.goal import Level
from app.schemas.goals import GoalText


class LevelTestCreate(BaseModel):
    text: GoalText


class LevelQuestionView(BaseModel):
    prompt: str
    options: list[str]


class LevelTestView(BaseModel):
    test_id: UUID
    questions: list[LevelQuestionView]


class LevelTestAnswers(BaseModel):
    answers: list[int] = Field(max_length=12)  # one choice per question, in order


class LevelTestResult(BaseModel):
    correct: int
    total: int
    level: Level  # what the answers show; the student may still pick the other one
    current_level: Level | None  # of the newest map for this goal, if there is one
