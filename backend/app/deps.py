from typing import Annotated

from fastapi import Cookie, Depends, HTTPException

from app.config import get_settings
from app.db import DbSession
from app.models.user import User
from app.repositories.users import UsersRepo
from app.security import read_user_id

SESSION_COOKIE = "sid"


async def current_user(db: DbSession, sid: Annotated[str | None, Cookie()] = None) -> User:
    user_id = read_user_id(sid, get_settings().session_secret) if sid else None
    user = await UsersRepo(db).get(user_id) if user_id else None
    if user is None:
        raise HTTPException(status_code=401, detail="session_required")
    return user


CurrentUser = Annotated[User, Depends(current_user)]
