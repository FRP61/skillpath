from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.ai.gateway import AIInvalidOutputError, AIUnavailableError


def register_error_handlers(app: FastAPI) -> None:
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
