from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.quiz import Quiz, QuizAnswer


class QuizzesRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_skill(self, skill_id: UUID) -> Quiz | None:
        return await self.session.scalar(select(Quiz).where(Quiz.skill_id == skill_id))

    async def create_if_absent(self, skill_id: UUID, video_id: UUID, content: str) -> Quiz:
        """Two requests may generate at once; the first quiz wins and both get it."""
        statement = (
            insert(Quiz)
            .values(skill_id=skill_id, video_id=video_id, content=content)
            .on_conflict_do_nothing(index_elements=["skill_id"])
        )
        await self.session.execute(statement)
        return await self.session.scalar(
            select(Quiz).where(Quiz.skill_id == skill_id).execution_options(populate_existing=True)
        )

    async def delete(self, quiz: Quiz) -> None:
        await self.session.delete(quiz)
        await self.session.flush()

    async def answers(self, quiz_id: UUID) -> list[QuizAnswer]:
        query = select(QuizAnswer).where(QuizAnswer.quiz_id == quiz_id)
        return list((await self.session.scalars(query.order_by(QuizAnswer.question_index))).all())
