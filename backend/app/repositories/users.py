from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


class UsersRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self) -> User:
        user = User()
        self.session.add(user)
        await self.session.flush()
        return user

    async def get(self, user_id: UUID) -> User | None:
        return await self.session.get(User, user_id)
