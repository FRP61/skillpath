from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.xp import XpEvent


class XpRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def award(self, user_id: UUID, kind: str, ref: str, amount: int) -> bool:
        """Pay XP once per (user, kind, ref). False means it was already paid."""
        statement = (
            insert(XpEvent)
            .values(user_id=user_id, kind=kind, ref=ref, amount=amount)
            .on_conflict_do_nothing(constraint="xp_events_once_key")
            .returning(XpEvent.id)
        )
        return (await self.session.execute(statement)).first() is not None

    async def total(self, user_id: UUID) -> int:
        query = select(func.coalesce(func.sum(XpEvent.amount), 0)).where(XpEvent.user_id == user_id)
        return int((await self.session.execute(query)).scalar_one())

    async def event_times(self, user_id: UUID, days: int = 400) -> list[datetime]:
        query = select(XpEvent.created_at).where(
            XpEvent.user_id == user_id,
            XpEvent.created_at > func.now() - func.make_interval(0, 0, 0, days),
        )
        return list((await self.session.scalars(query)).all())
