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
        # Behind a TLS-terminating proxy (Render, Vercel) the request itself is plain http, so the
        # proxy tells us. Only the Secure flag depends on it, so a forged header gains nothing.
        secure=request.url.scheme == "https"
        or request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower() == "https",
    )
    return SessionResponse(user_id=user.id)
