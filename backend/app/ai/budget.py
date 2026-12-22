import logging
import math
from datetime import timedelta

from sqlalchemy import delete, func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import db
from app.models.ai_call import AiCall
from app.request_id import current_request_id

logger = logging.getLogger(__name__)

HOUR = timedelta(hours=1)
DAY = timedelta(days=1)


class AiBudget:
    """A cap on the calls the app makes to the AI router, shared by every student: per hour and
    per day. (One call can make the router try several models, so this is a bound on our calls,
    not an exact count of provider requests.)

    Students are anonymous and a new session is free, so a limit per student cannot protect the
    free provider quotas. This cap can: past it, only answers already in the cache are served.
    The check reads on the request's own connection; recording uses a short transaction of its
    own, so a call counts even if its request later fails.
    shortcut: a soft cap, parallel requests can overshoot it by a few calls.
    """

    def __init__(
        self, limit: int, daily_limit: int = 1000, task_limits: dict[str, int] | None = None
    ) -> None:
        self.limit = limit  # per hour
        self.daily_limit = daily_limit
        # Hourly caps for single tasks. A new goal always misses the cache, so without its own cap
        # a script making goals could spend the whole hour and leave the tutor and quiz dry.
        self.task_limits = task_limits or {}

    async def _count(self, session: AsyncSession) -> tuple[int, int]:
        """Calls in the last hour and in the last day."""
        in_hour = AiCall.created_at > func.now() - HOUR
        query = select(func.count().filter(in_hour), func.count()).where(
            AiCall.created_at > func.now() - DAY
        )
        hourly, daily = (await session.execute(query)).one()
        return hourly, daily

    async def _wait_seconds(self, session: AsyncSession, window: timedelta, over: int) -> int:
        """Seconds until the calls in the window drop enough to leave room for one more:
        the (over + 1)-th oldest call must have left the window."""
        leaves = func.extract("epoch", AiCall.created_at + window - func.now())
        query = (
            select(leaves)
            .where(AiCall.created_at > func.now() - window)
            .order_by(AiCall.created_at.asc())
            .offset(over)
            .limit(1)
        )
        wait = (await session.execute(query)).scalar()
        return max(1, min(math.ceil(wait or 60), int(window.total_seconds())))

    async def _task_wait(self, session: AsyncSession, task: str) -> int | None:
        """Seconds to wait when the task's own hourly cap is spent, else None."""
        limit = self.task_limits.get(task)
        if limit is None:
            return None
        in_window = (AiCall.task == task) & (AiCall.created_at > func.now() - HOUR)
        count = await session.scalar(select(func.count()).where(in_window))
        if count < limit:
            return None
        leaves = func.extract("epoch", AiCall.created_at + HOUR - func.now())
        query = select(leaves).where(in_window).order_by(AiCall.created_at.asc())
        wait = (await session.execute(query.offset(count - limit).limit(1))).scalar()
        return max(1, min(math.ceil(wait or 60), int(HOUR.total_seconds())))

    async def check(self, session: AsyncSession, task: str | None = None) -> None:
        """Raise AIUnavailableError when a budget is spent (or cannot be read)."""
        from app.ai.gateway import AIUnavailableError  # imported late: gateway imports this module

        try:
            hourly, daily = await self._count(session)
            if daily >= self.daily_limit:
                raise AIUnavailableError(
                    await self._wait_seconds(session, DAY, daily - self.daily_limit)
                )
            if hourly >= self.limit:
                raise AIUnavailableError(
                    await self._wait_seconds(session, HOUR, hourly - self.limit)
                )
            if task is not None and (wait := await self._task_wait(session, task)):
                raise AIUnavailableError(wait)
        except AIUnavailableError:
            raise
        except Exception:  # the budget cannot be read: refuse politely rather than fail with a 500
            logger.warning("AI budget check failed request_id=%s", current_request_id())
            raise AIUnavailableError(30) from None

    async def record(self, task: str) -> None:
        async with db.get_engine().begin() as connection:
            await connection.execute(insert(AiCall).values(task=task))
            # keep the table small: nothing older than a day is ever looked at
            await connection.execute(
                delete(AiCall).where(AiCall.created_at < func.now() - timedelta(days=1))
            )
