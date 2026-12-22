from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.repositories.users import UsersRepo


async def delete_account(user: User, db: AsyncSession) -> None:
    await UsersRepo(db).delete(user)
