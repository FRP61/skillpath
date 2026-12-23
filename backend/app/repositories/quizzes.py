from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.goal import Goal
from app.models.quiz import Quiz, QuizAnswer
from app.models.skill import Skill


class QuizzesRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_skill(self, skill_id: UUID) -> Quiz | None:
        return await self.session.scalar(select(Quiz).where(Quiz.skill_id == skill_id))

    async def lock_user(self, user_id: UUID) -> None:
        """One quiz answer at a time per student until the transaction ends. Completion and
        unlocking are decided from all answers, so parallel answers must not miss each other."""
        key = func.hashtext(f"quiz:{user_id}")
        await self.session.execute(select(func.pg_advisory_xact_lock(key)))

    async def lock_skill(self, skill_id: UUID) -> None:
        """Two requests for one quiz wait for each other, so the AI is asked once."""
        key = func.hashtext(f"new_quiz:{skill_id}")
        await self.session.execute(select(func.pg_advisory_xact_lock(key)))

    async def get_for_user(self, quiz_id: UUID, user_id: UUID) -> Quiz | None:
        """The quiz, only if its skill belongs to the user."""
        query = (
            select(Quiz)
            .join(Skill, Skill.id == Quiz.skill_id)
            .join(Goal, Goal.id == Skill.goal_id)
            .where(Quiz.id == quiz_id, Goal.user_id == user_id)
        )
        return await self.session.scalar(query)

    async def add_answer(self, quiz_id: UUID, index: int, choice: int, correct: bool) -> bool:
        """Store the first answer to a question. False means one was stored already."""
        statement = (
            insert(QuizAnswer)
            .values(quiz_id=quiz_id, question_index=index, choice_index=choice, correct=correct)
            .on_conflict_do_nothing(index_elements=["quiz_id", "question_index"])
            .returning(QuizAnswer.question_index)
        )
        return (await self.session.execute(statement)).first() is not None

    async def delete_answers(self, quiz_id: UUID) -> None:
        await self.session.execute(delete(QuizAnswer).where(QuizAnswer.quiz_id == quiz_id))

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
