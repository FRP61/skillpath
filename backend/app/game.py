from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

XP_PER_LEVEL = 100


def level_for(xp: int) -> int:
    return max(xp, 0) // XP_PER_LEVEL + 1


def xp_into_level(xp: int) -> int:
    return max(xp, 0) % XP_PER_LEVEL


def local_date(moment: datetime, zone: str) -> date:
    """The calendar day of a moment for a student in the given IANA time zone."""
    return moment.astimezone(ZoneInfo(zone)).date()


def streak_days(active_days: set[date], today: date) -> int:
    """Consecutive active days. Alive until the end of today: if nothing happened yet today the
    run that ended yesterday still counts."""
    day = today if today in active_days else today - timedelta(days=1)
    count = 0
    while day in active_days:
        count += 1
        day -= timedelta(days=1)
    return count
