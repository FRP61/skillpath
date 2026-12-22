from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.level_test import LevelTest


class LevelTestRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def lock(self, key: str) -> None:
        await self.session.execute(select(func.pg_advisory_xact_lock(func.hashtext(key))))

    async def list_newest_first(self, user_id: UUID, goal_key: str, limit: int) -> list[LevelTest]:
        query = (
            select(LevelTest)
            .where(LevelTest.user_id == user_id, LevelTest.goal_key == goal_key)
            .order_by(LevelTest.created_at.desc())
            .limit(limit)
        )
        return list(await self.session.scalars(query))

    async def get_for_update(self, test_id: UUID, user_id: UUID) -> LevelTest | None:
        """The row stays locked until the request ends, so a test is submitted once."""
        query = (
            select(LevelTest)
            .where(LevelTest.id == test_id, LevelTest.user_id == user_id)
            .with_for_update()
        )
        return await self.session.scalar(query)

    async def add(self, user_id: UUID, goal_key: str, content: str) -> LevelTest:
        test = LevelTest(user_id=user_id, goal_key=goal_key, content=content)
        self.session.add(test)
        await self.session.flush()
        return test
