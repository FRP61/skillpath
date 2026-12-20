from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.db import DbSession
from app.deps import CurrentUser
from app.routers.goals import NO_SESSION
from app.schemas.goals import ErrorResponse
from app.schemas.progress import AnswerRequest, AnswerResponse
from app.schemas.quiz import QuizResponse
from app.services import quiz

router = APIRouter()

NOT_FOUND = {404: {"model": ErrorResponse, "description": "quiz_not_found"}}


@router.post(
    "/quizzes/{quiz_id}/answer",
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        400: {"model": ErrorResponse, "description": "invalid_answer"},
    },
)
async def answer_question(
    quiz_id: UUID, payload: AnswerRequest, user: CurrentUser, db: DbSession
) -> AnswerResponse:
    """The first answer to a question counts and earns XP; a repeat only shows the result."""
    result = await quiz.answer_question(
        user, quiz_id, payload.question_index, payload.choice_index, db
    )
    if result is None:
        raise HTTPException(status_code=404, detail="quiz_not_found")
    return result


@router.post(
    "/quizzes/{quiz_id}/retry",
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        409: {"model": ErrorResponse, "description": "retry_not_allowed"},
    },
)
async def retry_quiz(quiz_id: UUID, user: CurrentUser, db: DbSession) -> QuizResponse:
    """Start a finished quiz that was not passed again."""
    result = await quiz.retry_quiz(user, quiz_id, db)
    if result is None:
        raise HTTPException(status_code=404, detail="quiz_not_found")
    return result
