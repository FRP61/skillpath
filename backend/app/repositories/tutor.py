from datetime import timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.tutor import TutorMessage


class TutorRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, user_id: UUID, skill_id: UUID) -> None:
        self.session.add(TutorMessage(user_id=user_id, skill_id=skill_id))
        await self.session.flush()

    async def lock_user(self, user_id: UUID) -> None:
        """One tutor request at a time per user until the transaction ends, so parallel
        requests cannot all pass the limit check before any of them is counted."""
        key = func.hashtext(f"tutor:{user_id}")
        await self.session.execute(select(func.pg_advisory_xact_lock(key)))

    async def recent(self, user_id: UUID, window: timedelta) -> tuple[int, float | None]:
        """Answered questions in the window, and seconds until the oldest one leaves it.
        Computed with the database clock, which also stamps created_at."""
        oldest = func.min(TutorMessage.created_at)
        query = select(func.count(), func.extract("epoch", oldest + window - func.now())).where(
            TutorMessage.user_id == user_id, TutorMessage.created_at > func.now() - window
        )
        count, wait = (await self.session.execute(query)).one()
        return count, float(wait) if wait is not None else None
