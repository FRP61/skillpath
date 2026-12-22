from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.ai.gateway import AIInvalidOutputError, AIUnavailableError
from app.services.errors import RateLimitedError, SkillLockedError
from app.services.lesson import NoVideoChosenError
from app.services.placement import AlreadySubmittedError, NothingToPlaceError
from app.services.progress import InvalidTimeZoneError
from app.services.quiz import InvalidAnswerError, RetryNotAllowedError
from app.services.videos import NoVideosAvailableError, VideoNotAvailableError


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(NothingToPlaceError)
    async def nothing_to_place(request: Request, error: NothingToPlaceError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": "nothing_to_place"})

    @app.exception_handler(AlreadySubmittedError)
    async def already_submitted(request: Request, error: AlreadySubmittedError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": "already_submitted"})

    @app.exception_handler(AIUnavailableError)
    async def ai_unavailable(request: Request, error: AIUnavailableError) -> JSONResponse:
        return JSONResponse(
            status_code=503,
            content={"detail": "ai_unavailable"},
            headers={"Retry-After": str(error.retry_after_seconds)},
        )

    @app.exception_handler(AIInvalidOutputError)
    async def ai_invalid_output(request: Request, error: AIInvalidOutputError) -> JSONResponse:
        return JSONResponse(status_code=502, content={"detail": "ai_invalid_output"})

    @app.exception_handler(NoVideosAvailableError)
    async def no_videos(request: Request, error: NoVideosAvailableError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": "no_videos_available"})

    @app.exception_handler(VideoNotAvailableError)
    async def video_not_available(request: Request, error: VideoNotAvailableError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": "video_not_available"})

    @app.exception_handler(NoVideoChosenError)
    async def no_video_chosen(request: Request, error: NoVideoChosenError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": "no_video_chosen"})

    @app.exception_handler(RateLimitedError)
    async def rate_limited(request: Request, error: RateLimitedError) -> JSONResponse:
        return JSONResponse(
            status_code=429,
            content={"detail": "rate_limited"},
            headers={"Retry-After": str(error.retry_after_seconds)},
        )

    @app.exception_handler(InvalidAnswerError)
    async def invalid_answer(request: Request, error: InvalidAnswerError) -> JSONResponse:
        return JSONResponse(status_code=400, content={"detail": "invalid_answer"})

    @app.exception_handler(RetryNotAllowedError)
    async def retry_not_allowed(request: Request, error: RetryNotAllowedError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": "retry_not_allowed"})

    @app.exception_handler(InvalidTimeZoneError)
    async def invalid_time_zone(request: Request, error: InvalidTimeZoneError) -> JSONResponse:
        return JSONResponse(status_code=400, content={"detail": "invalid_time_zone"})

    @app.exception_handler(SkillLockedError)
    async def skill_locked(request: Request, error: SkillLockedError) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": "skill_locked"})
