from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.goal import Goal
from app.models.placement import Placement


class PlacementRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def lock(self, key: str) -> None:
        await self.session.execute(select(func.pg_advisory_xact_lock(func.hashtext(key))))

    async def get_by_goal(self, goal_id: UUID) -> Placement | None:
        return await self.session.scalar(select(Placement).where(Placement.goal_id == goal_id))

    async def get_for_user(self, placement_id: UUID, user_id: UUID) -> Placement | None:
        query = (
            select(Placement)
            .join(Goal, Goal.id == Placement.goal_id)
            .where(Placement.id == placement_id, Goal.user_id == user_id)
        )
        return await self.session.scalar(query)

    async def add(self, goal_id: UUID, content: str) -> Placement:
        placement = Placement(goal_id=goal_id, content=content)
        self.session.add(placement)
        await self.session.flush()
        return placement
