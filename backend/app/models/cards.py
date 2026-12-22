from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Flashcard(Base):
    """One card of a skill's deck. Skills belong to one student, so decks are never shared."""

    __tablename__ = "flashcards"
    __table_args__ = (UniqueConstraint("skill_id", "position"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    skill_id: Mapped[UUID] = mapped_column(ForeignKey("skills.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(Integer)
    front: Mapped[str] = mapped_column(String(300))
    back: Mapped[str] = mapped_column(String(300))


class CardReview(Base):
    """Where a card is in the schedule. No row means the card was never reviewed."""

    __tablename__ = "card_reviews"

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    card_id: Mapped[UUID] = mapped_column(
        ForeignKey("flashcards.id", ondelete="CASCADE"), primary_key=True
    )
    box: Mapped[int] = mapped_column(Integer)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
