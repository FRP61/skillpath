from fastapi import APIRouter, Request, Response

from app.config import get_settings
from app.db import DbSession
from app.deps import SESSION_COOKIE
from app.repositories.users import UsersRepo
from app.schemas.session import SessionResponse
from app.security import sign_user_id

router = APIRouter()

ONE_YEAR = 60 * 60 * 24 * 365


@router.post("/session")
async def create_session(request: Request, response: Response, db: DbSession) -> SessionResponse:
    user = await UsersRepo(db).create()
    response.set_cookie(
        SESSION_COOKIE,
        sign_user_id(user.id, get_settings().session_secret),
        max_age=ONE_YEAR,
        httponly=True,
        samesite="lax",
        # shortcut: behind a TLS proxy the scheme can read "http" unless uvicorn trusts
        # X-Forwarded-Proto; check on the real deploy (docs/MASTER_PLAN.md E14.3).
        secure=request.url.scheme == "https",
    )
    return SessionResponse(user_id=user.id)
