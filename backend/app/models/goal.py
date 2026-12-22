from datetime import datetime
from typing import Literal
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

Level = Literal["beginner", "some"]


class Goal(Base):
    __tablename__ = "goals"
    __table_args__ = (CheckConstraint("level in ('beginner', 'some')", name="goals_level_check"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(String(200))
    level: Mapped[str] = mapped_column(String(16))
    # SHA-256 of the pasted job posting; the posting itself is not stored.
    posting_hash: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
