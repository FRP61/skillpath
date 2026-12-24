from uuid import UUID

from pydantic import BaseModel, Field


class AnswerRequest(BaseModel):
    question_index: int = Field(ge=0)
    choice_index: int = Field(ge=0)


class AnswerResponse(BaseModel):
    correct: bool
    correct_index: int
    explanation: str
    start_seconds: int | None  # where the video explains it, when a transcript backs it
    xp_earned: int
    already_answered: bool  # the first answer to a question is the one that counts
    quiz_complete: bool
    passed: bool | None  # set once the quiz is complete
    unlocked_skill_ids: list[UUID]
    review_card_added: bool = False  # the missed question is now a card, due in 12 hours


class NextSkill(BaseModel):
    id: UUID
    name: str
    goal_id: UUID
    goal: str


class ProgressResponse(BaseModel):
    xp: int
    level: int
    xp_into_level: int
    xp_for_next_level: int
    streak_days: int


class TodayResponse(BaseModel):
    progress: ProgressResponse
    due_cards: int  # flashcards that are new or due for review
    next_skill: NextSkill | None  # where to continue; none while no skill is open
