from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.goal import Goal
from app.models.homework import Homework, HomeworkSubmission
from app.models.skill import Skill


class HomeworkRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def lock(self, key: str) -> None:
        """Wait for other requests with the same key until the transaction ends."""
        await self.session.execute(select(func.pg_advisory_xact_lock(func.hashtext(key))))

    async def get_by_skill(self, skill_id: UUID) -> Homework | None:
        return await self.session.scalar(select(Homework).where(Homework.skill_id == skill_id))

    async def create_if_absent(self, skill_id: UUID, content: str) -> Homework:
        await self.session.execute(
            insert(Homework)
            .values(skill_id=skill_id, content=content)
            .on_conflict_do_nothing(index_elements=["skill_id"])
        )
        return await self.session.scalar(
            select(Homework)
            .where(Homework.skill_id == skill_id)
            .execution_options(populate_existing=True)
        )

    async def get_for_user(self, homework_id: UUID, user_id: UUID) -> Homework | None:
        """The task, only if its skill belongs to the user."""
        query = (
            select(Homework)
            .join(Skill, Skill.id == Homework.skill_id)
            .join(Goal, Goal.id == Skill.goal_id)
            .where(Homework.id == homework_id, Goal.user_id == user_id)
        )
        return await self.session.scalar(query)

    async def stats(self, homework_id: UUID, user_id: UUID) -> tuple[int, bool]:
        """How many reviewed submissions the student has for the task, and whether one passed."""
        query = select(func.count(), func.coalesce(func.bool_or(HomeworkSubmission.passed), False))
        query = query.where(
            HomeworkSubmission.homework_id == homework_id, HomeworkSubmission.user_id == user_id
        )
        count, passed = (await self.session.execute(query)).one()
        return count, bool(passed)

    async def add_submission(
        self, homework_id: UUID, user_id: UUID, kind: str, content: str, review: str, passed: bool
    ) -> None:
        self.session.add(
            HomeworkSubmission(
                homework_id=homework_id,
                user_id=user_id,
                kind=kind,
                content=content,
                review=review,
                passed=passed,
            )
        )
        await self.session.flush()

    async def recent_submissions(
        self, user_id: UUID, window_seconds: int
    ) -> tuple[int, float | None]:
        """Reviewed submissions in the window, and seconds until the oldest one leaves it
        (database clock, which also stamps created_at)."""
        window = func.make_interval(0, 0, 0, 0, 0, 0, window_seconds)
        oldest = func.min(HomeworkSubmission.created_at)
        query = select(func.count(), func.extract("epoch", oldest + window - func.now())).where(
            HomeworkSubmission.user_id == user_id,
            HomeworkSubmission.created_at > func.now() - window,
        )
        count, wait = (await self.session.execute(query)).one()
        return count, float(wait) if wait is not None else None
