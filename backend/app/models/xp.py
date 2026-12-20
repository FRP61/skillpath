from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class XpEvent(Base):
    """One XP award. The unique key makes every award idempotent: the same (user, kind, ref)
    can be paid only once, however many times the request is repeated."""

    __tablename__ = "xp_events"
    __table_args__ = (
        UniqueConstraint("user_id", "kind", "ref", name="xp_events_once_key"),
        Index("ix_xp_events_user_created", "user_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(32))
    amount: Mapped[int] = mapped_column(Integer)
    ref: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
