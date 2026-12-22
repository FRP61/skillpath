from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.cards import CardReview, Flashcard
from app.models.goal import Goal
from app.models.skill import Skill

# Positions from here up hold cards made from missed quiz questions; the AI deck sits below.
MISTAKE_POSITION = 100


class CardsRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def lock_skill(self, skill_id: UUID) -> None:
        """Two requests for one deck wait for each other, so the AI is asked once."""
        await self.session.execute(
            select(func.pg_advisory_xact_lock(func.hashtext(f"cards:{skill_id}")))
        )

    async def deck(self, skill_id: UUID) -> list[Flashcard]:
        query = select(Flashcard).where(Flashcard.skill_id == skill_id).order_by(Flashcard.position)
        return list((await self.session.scalars(query)).all())

    async def add_deck(self, skill_id: UUID, cards: list[tuple[str, str]]) -> None:
        for position, (front, back) in enumerate(cards):
            self.session.add(
                Flashcard(skill_id=skill_id, position=position, front=front, back=back)
            )
        await self.session.flush()

    async def add_mistake(self, skill_id: UUID, front: str, back: str) -> Flashcard | None:
        """One card per missed question of a skill; None when it is there already."""
        cards = await self.deck(skill_id)
        if any(card.front == front for card in cards):
            return None
        position = max([MISTAKE_POSITION - 1, *(card.position for card in cards)]) + 1
        card = Flashcard(skill_id=skill_id, position=position, front=front, back=back)
        self.session.add(card)
        await self.session.flush()
        return card

    def _due(self, user_id: UUID, now: datetime):
        """Cards of the student's skills that were never reviewed or are due."""
        return (
            select(Flashcard, Skill.name, CardReview.due_at)
            .join(Skill, Skill.id == Flashcard.skill_id)
            .join(Goal, Goal.id == Skill.goal_id)
            .outerjoin(
                CardReview, (CardReview.card_id == Flashcard.id) & (CardReview.user_id == user_id)
            )
            .where(
                Goal.user_id == user_id, (CardReview.due_at.is_(None)) | (CardReview.due_at <= now)
            )
        )

    async def due(self, user_id: UUID, now: datetime, limit: int):
        query = (
            self._due(user_id, now)
            .order_by(CardReview.due_at.asc().nulls_last(), Flashcard.skill_id, Flashcard.position)
            .limit(limit)
        )
        return (await self.session.execute(query)).all()

    async def due_count(self, user_id: UUID, now: datetime) -> int:
        subquery = self._due(user_id, now).subquery()
        return await self.session.scalar(select(func.count()).select_from(subquery)) or 0

    async def get_for_user(self, card_id: UUID, user_id: UUID) -> Flashcard | None:
        query = (
            select(Flashcard)
            .join(Skill, Skill.id == Flashcard.skill_id)
            .join(Goal, Goal.id == Skill.goal_id)
            .where(Flashcard.id == card_id, Goal.user_id == user_id)
        )
        return await self.session.scalar(query)

    async def box_of(self, user_id: UUID, card_id: UUID) -> int | None:
        query = select(CardReview.box).where(
            CardReview.user_id == user_id, CardReview.card_id == card_id
        )
        return await self.session.scalar(query)

    async def save_review(self, user_id: UUID, card_id: UUID, box: int, due_at: datetime) -> None:
        statement = insert(CardReview).values(
            user_id=user_id, card_id=card_id, box=box, due_at=due_at
        )
        await self.session.execute(
            statement.on_conflict_do_update(
                index_elements=["user_id", "card_id"], set_={"box": box, "due_at": due_at}
            )
        )
