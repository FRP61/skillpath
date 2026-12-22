import json
from datetime import datetime
from uuid import UUID

from sqlalchemy import String, cast, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.goal import Goal
from app.models.homework import Homework, HomeworkSubmission
from app.models.passport import Passport
from app.models.quiz import Quiz, QuizAnswer
from app.models.skill import Skill
from app.models.xp import XpEvent


class PassportRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def upsert(self, user_id: UUID, token: str, name: str | None) -> Passport:
        """The token of an existing passport is kept; only the name changes, and only when
        one was sent (None keeps it, "" removes it)."""
        new_name = Passport.name if name is None else (name or None)
        await self.session.execute(
            insert(Passport)
            .values(user_id=user_id, token=token, name=name or None)
            .on_conflict_do_update(index_elements=["user_id"], set_={"name": new_name})
        )
        return await self.session.get(Passport, user_id, populate_existing=True)

    async def by_token(self, token: str) -> Passport | None:
        return await self.session.scalar(select(Passport).where(Passport.token == token))

    async def delete(self, user_id: UUID) -> None:
        passport = await self.session.get(Passport, user_id)
        if passport:
            await self.session.delete(passport)

    async def skills(self, user_id: UUID) -> list[tuple[UUID, str, UUID, str]]:
        """(goal id, goal text, skill id, skill name), in the order of the maps."""
        query = (
            select(Goal.id, Goal.text, Skill.id, Skill.name)
            .join(Skill, Skill.goal_id == Goal.id)
            .where(Goal.user_id == user_id)
            .order_by(Goal.created_at, Goal.id, Skill.position)
        )
        return [tuple(row) for row in (await self.session.execute(query)).all()]

    async def passed_quizzes(self, user_id: UUID) -> dict[UUID, datetime]:
        """Skill id to the moment its quiz was passed (the XP event paid then)."""
        query = (
            select(Skill.id, XpEvent.created_at)
            .join(XpEvent, XpEvent.ref == cast(Skill.id, String))
            .where(XpEvent.user_id == user_id, XpEvent.kind == "skill_passed")
        )
        return dict((await self.session.execute(query)).all())

    async def quiz_scores(self, user_id: UUID) -> dict[UUID, tuple[int, int]]:
        """Skill id to (right answers, questions)."""
        query = (
            select(Quiz.skill_id, Quiz.content, func.count().filter(QuizAnswer.correct))
            .join(QuizAnswer, QuizAnswer.quiz_id == Quiz.id)
            .join(Skill, Skill.id == Quiz.skill_id)
            .join(Goal, Goal.id == Skill.goal_id)
            .where(Goal.user_id == user_id)
            .group_by(Quiz.skill_id, Quiz.content)
        )
        rows = (await self.session.execute(query)).all()
        return {
            skill: (right, len(json.loads(content)["questions"])) for skill, content, right in rows
        }

    async def passed_practice(self, user_id: UUID) -> set[UUID]:
        query = (
            select(Homework.skill_id)
            .join(HomeworkSubmission, HomeworkSubmission.homework_id == Homework.id)
            .where(HomeworkSubmission.user_id == user_id, HomeworkSubmission.passed)
        )
        return set(await self.session.scalars(query))
