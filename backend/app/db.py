from collections.abc import AsyncIterator
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings


class Base(DeclarativeBase):
    pass


def make_engine(url: str) -> AsyncEngine:
    return create_async_engine(
        url,
        pool_pre_ping=True,
        # Error messages are logged; without this they quote goals and answers of students.
        hide_parameters=True,
        # A request keeps its connection while it waits for an AI call (up to a minute), so the
        # pool must be larger than the number of such requests plus the short extra connections
        # used for the AI budget.
        pool_size=10,
        max_overflow=20,
    )


@lru_cache
def get_engine() -> AsyncEngine:
    return make_engine(get_settings().database_url)


async def get_db() -> AsyncIterator[AsyncSession]:
    # One session per request; the request commits or rolls back as a whole.
    async with async_sessionmaker(get_engine(), expire_on_commit=False)() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


# scope="function" makes the commit run before the response is sent. With the default
# scope FastAPI commits after the response, so a fast follow-up request may not see the data.
DbSession = Annotated[AsyncSession, Depends(get_db, scope="function")]
