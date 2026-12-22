from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Response

from app.db import DbSession
from app.deps import CurrentUser
from app.routers.goals import NO_SESSION
from app.schemas.goals import ErrorResponse
from app.schemas.passport import PassportLink, PassportRequest, PassportView
from app.services import passport

router = APIRouter()


@router.post("/me/passport", responses={**NO_SESSION})
async def make_passport(payload: PassportRequest, user: CurrentUser, db: DbSession) -> PassportLink:
    """Make the public link of the student's proven skills, or change the name shown on it."""
    return await passport.make_link(user, payload.name, db)


@router.delete("/me/passport", status_code=204, responses={**NO_SESSION})
async def revoke_passport(user: CurrentUser, db: DbSession) -> Response:
    await passport.revoke_link(user, db)
    return Response(status_code=204)


@router.get(
    "/passports/{token}",
    responses={404: {"model": ErrorResponse, "description": "passport_not_found"}},
)
async def view_passport(
    token: Annotated[str, Path(max_length=64)], db: DbSession, response: Response
) -> PassportView:
    """Public: anyone with the link can read it."""
    result = await passport.view(token, db)
    if result is None:
        raise HTTPException(status_code=404, detail="passport_not_found")
    # A revoked link must stop working at once, and the page is not for search engines.
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Robots-Tag"] = "noindex"
    response.headers["Referrer-Policy"] = "no-referrer"
    return result
