from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.errors import register_error_handlers
from app.request_id import RequestIdMiddleware, UnhandledErrorMiddleware
from app.routers import (
    cards,
    goals,
    health,
    homework,
    level_test,
    me,
    passport,
    placement,
    quizzes,
    session,
    skills,
)


def create_app() -> FastAPI:
    app = FastAPI(title="SkillPath API")
    # Middleware added first sits innermost: errors become JSON inside CORS and the request id.
    app.add_middleware(UnhandledErrorMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID"],
    )
    app.add_middleware(RequestIdMiddleware)  # added last, so it wraps everything

    register_error_handlers(app)
    app.include_router(session.router)
    app.include_router(level_test.router)
    app.include_router(goals.router)
    app.include_router(skills.router)
    app.include_router(quizzes.router)
    app.include_router(cards.router)
    app.include_router(homework.router)
    app.include_router(passport.router)
    app.include_router(placement.router)
    app.include_router(me.router)
    app.include_router(health.router)

    return app


app = create_app()
