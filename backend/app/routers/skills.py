from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.ai.gateway import AIGateway, get_gateway
from app.db import DbSession
from app.deps import CurrentUser
from app.routers.goals import AI_ERRORS, NO_SESSION
from app.schemas.explain import ExplainRequest, ExplainResponse
from app.schemas.goals import ErrorResponse
from app.schemas.lesson import LessonResponse
from app.schemas.quiz import QuizResponse
from app.schemas.tutor import AskTutor, TutorResponse
from app.schemas.videos import ChooseVideo, ChosenVideo, SuggestionsResponse
from app.services import explain, lesson, quiz, tutor, videos
from app.slots import ai_slot

router = APIRouter()

NOT_FOUND = {404: {"model": ErrorResponse, "description": "skill_not_found"}}


@router.post(
    "/skills/{skill_id}/videos/suggest",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        409: {"model": ErrorResponse, "description": "no_videos_available or skill_locked"},
        **AI_ERRORS,
    },
)
async def suggest_videos(
    skill_id: UUID,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> SuggestionsResponse:
    result = await videos.suggest_videos(user, skill_id, db, gateway)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result


@router.put(
    "/skills/{skill_id}/video",
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        409: {"model": ErrorResponse, "description": "video_not_available or skill_locked"},
    },
)
async def choose_video(
    skill_id: UUID, payload: ChooseVideo, user: CurrentUser, db: DbSession
) -> ChosenVideo:
    result = await videos.choose_video(user, skill_id, payload.video_id, db)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result


@router.get(
    "/skills/{skill_id}/lesson",
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        409: {"model": ErrorResponse, "description": "no_video_chosen"},
    },
)
async def get_lesson(skill_id: UUID, user: CurrentUser, db: DbSession) -> LessonResponse:
    result = await lesson.get_lesson(user, skill_id, db)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result


@router.post(
    "/skills/{skill_id}/tutor",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        409: {"model": ErrorResponse, "description": "no_video_chosen"},
        **AI_ERRORS,
    },
)
async def ask_tutor(
    skill_id: UUID,
    payload: AskTutor,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> TutorResponse:
    result = await tutor.ask_tutor(user, skill_id, payload.question, db, gateway, payload.language)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result


@router.post(
    "/skills/{skill_id}/quiz",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        409: {"model": ErrorResponse, "description": "no_video_chosen or skill_locked"},
        **AI_ERRORS,
    },
)
async def create_or_get_quiz(
    skill_id: UUID,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> QuizResponse:
    """Creates the quiz of a skill on the first call and returns the same quiz afterwards."""
    result = await quiz.get_or_create_quiz(user, skill_id, db, gateway)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result


@router.post(
    "/skills/{skill_id}/explain",
    dependencies=[Depends(ai_slot)],
    responses={
        **NO_SESSION,
        **NOT_FOUND,
        409: {"model": ErrorResponse, "description": "no_video_chosen or skill_locked"},
        **AI_ERRORS,
    },
)
async def explain_back(
    skill_id: UUID,
    payload: ExplainRequest,
    user: CurrentUser,
    db: DbSession,
    gateway: Annotated[AIGateway, Depends(get_gateway)],
) -> ExplainResponse:
    """The student explains the skill in their own words; the AI shows what is missing."""
    result = await explain.explain_back(user, skill_id, payload.explanation, db, gateway)
    if result is None:
        raise HTTPException(status_code=404, detail="skill_not_found")
    return result
