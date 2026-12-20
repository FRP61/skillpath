from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.errors import register_error_handlers
from app.routers import goals, me, quizzes, session, skills


def create_app() -> FastAPI:
    app = FastAPI(title="SkillPath API")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_error_handlers(app)
    app.include_router(session.router)
    app.include_router(goals.router)
    app.include_router(skills.router)
    app.include_router(quizzes.router)
    app.include_router(me.router)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
