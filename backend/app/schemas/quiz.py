from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class QuestionView(BaseModel):
    index: int
    type: Literal["choice", "true_false"]
    prompt: str
    options: list[str]
    answered: bool
    # Filled in only after the student has answered this question:
    choice_index: int | None = None
    correct: bool | None = None
    correct_index: int | None = None
    explanation: str | None = None
    start_seconds: int | None = None  # where the video explains it, when a transcript backs it


class QuizResponse(BaseModel):
    quiz_id: UUID
    skill_id: UUID
    video_id: UUID  # the video the questions and their timestamps belong to
    questions: list[QuestionView]
