from datetime import UTC, datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy.ext.asyncio import AsyncSession

from app.game import XP_PER_LEVEL, level_for, local_date, streak_days, xp_into_level
from app.models.user import User
from app.repositories.cards import CardsRepo
from app.repositories.goals import GoalsRepo
from app.repositories.xp import XpRepo
from app.schemas.progress import NextSkill, ProgressResponse, TodayResponse


class InvalidTimeZoneError(Exception):
    pass


async def get_progress(user: User, tz: str, db: AsyncSession) -> ProgressResponse:
    try:
        ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        raise InvalidTimeZoneError from None
    xp_repo = XpRepo(db)
    xp = await xp_repo.total(user.id)
    days = {local_date(moment, tz) for moment in await xp_repo.event_times(user.id)}
    today = local_date(datetime.now(UTC), tz)
    into = xp_into_level(xp)
    return ProgressResponse(
        xp=xp,
        level=level_for(xp),
        xp_into_level=into,
        xp_for_next_level=XP_PER_LEVEL - into,
        streak_days=streak_days(days, today),
    )


async def get_today(user: User, tz: str, db: AsyncSession) -> TodayResponse:
    progress = await get_progress(user, tz, db)
    found = await GoalsRepo(db).next_open_skill(user.id)
    next_skill = None
    if found:
        skill, goal = found
        next_skill = NextSkill(id=skill.id, name=skill.name, goal_id=goal.id, goal=goal.text)
    due = await CardsRepo(db).due_count(user.id, datetime.now(UTC))
    return TodayResponse(progress=progress, due_cards=due, next_skill=next_skill)
