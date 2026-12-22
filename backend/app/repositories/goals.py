from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.goal import Goal
from app.models.homework import Homework, HomeworkSubmission
from app.models.skill import Skill, SkillEdge, UserSkill


@dataclass
class NewSkill:
    name: str
    description: str
    requires: list[str]  # names of other skills in the same roadmap


@dataclass
class SkillRow:
    id: UUID
    name: str
    description: str
    position: int
    requires: list[UUID]
    status: str
    practice_done: bool = False


class GoalsRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(
        self, user_id: UUID, text: str, level: str, posting_hash: str | None = None
    ) -> Goal:
        goal = Goal(user_id=user_id, text=text, level=level, posting_hash=posting_hash)
        self.session.add(goal)
        await self.session.flush()
        return goal

    async def get(self, goal_id: UUID, user_id: UUID) -> Goal | None:
        return await self.session.scalar(
            select(Goal).where(Goal.id == goal_id, Goal.user_id == user_id)
        )

    async def list_newest_first(self, user_id: UUID) -> list[Goal]:
        query = select(Goal).where(Goal.user_id == user_id).order_by(Goal.created_at.desc())
        return list(await self.session.scalars(query))

    async def get_skill(self, skill_id: UUID, user_id: UUID) -> Skill | None:
        query = (
            select(Skill)
            .join(Goal, Goal.id == Skill.goal_id)
            .where(Skill.id == skill_id, Goal.user_id == user_id)
        )
        return await self.session.scalar(query)

    async def next_open_skill(self, user_id: UUID) -> tuple[Skill, Goal] | None:
        """The first open skill of the newest goal that has one."""
        query = (
            select(Skill, Goal)
            .join(Goal, Goal.id == Skill.goal_id)
            .join(UserSkill, UserSkill.skill_id == Skill.id)
            .where(
                Goal.user_id == user_id, UserSkill.user_id == user_id, UserSkill.status == "open"
            )
            .order_by(Goal.created_at.desc(), Goal.id, Skill.position)
            .limit(1)
        )
        row = (await self.session.execute(query)).first()
        return (row[0], row[1]) if row else None

    async def find_recent(
        self,
        user_id: UUID,
        text: str,
        level: str,
        within_seconds: int,
        posting_hash: str | None = None,
    ) -> Goal | None:
        query = (
            select(Goal)
            .where(
                Goal.user_id == user_id,
                Goal.text == text,
                Goal.level == level,
                Goal.posting_hash == posting_hash,  # None compares as IS NULL
                Goal.created_at >= func.now() - timedelta(seconds=within_seconds),
            )
            .order_by(Goal.created_at.desc())
            .limit(1)
        )
        return await self.session.scalar(query)

    async def add_roadmap(self, goal_id: UUID, skills: list[NewSkill]) -> None:
        goal = await self.session.get(Goal, goal_id)
        rows = [
            Skill(goal_id=goal_id, name=s.name, description=s.description, position=i)
            for i, s in enumerate(skills)
        ]
        self.session.add_all(rows)
        await self.session.flush()

        ids = {row.name: row.id for row in rows}
        for row, skill in zip(rows, skills, strict=True):
            for required in skill.requires:
                self.session.add(SkillEdge(skill_id=row.id, requires_skill_id=ids[required]))
            status = "locked" if skill.requires else "open"
            self.session.add(UserSkill(user_id=goal.user_id, skill_id=row.id, status=status))
        await self.session.flush()

    async def get_roadmap(self, goal_id: UUID, user_id: UUID) -> list[SkillRow]:
        # Joining user_skills on user_id means another user's goal returns nothing.
        query = (
            select(Skill, UserSkill.status)
            .join(UserSkill, UserSkill.skill_id == Skill.id)
            .where(Skill.goal_id == goal_id, UserSkill.user_id == user_id)
            .order_by(Skill.position)
        )
        found = (await self.session.execute(query)).all()
        edges = await self.session.execute(
            select(SkillEdge.skill_id, SkillEdge.requires_skill_id).where(
                SkillEdge.skill_id.in_([skill.id for skill, _ in found])
            )
        )
        requires: dict[UUID, list[UUID]] = {skill.id: [] for skill, _ in found}
        for skill_id, required_id in edges:
            requires[skill_id].append(required_id)
        practiced = set(
            await self.session.scalars(
                select(Homework.skill_id)
                .join(HomeworkSubmission, HomeworkSubmission.homework_id == Homework.id)
                .where(
                    Homework.skill_id.in_([skill.id for skill, _ in found]),
                    HomeworkSubmission.user_id == user_id,
                    HomeworkSubmission.passed,
                )
            )
        )
        return [
            SkillRow(
                skill.id,
                skill.name,
                skill.description,
                skill.position,
                requires[skill.id],
                status,
                skill.id in practiced,
            )
            for skill, status in found
        ]

    async def mark_done(self, user_id: UUID, skill_id: UUID) -> None:
        await self.session.execute(
            update(UserSkill)
            .where(UserSkill.user_id == user_id, UserSkill.skill_id == skill_id)
            .values(status="done")
        )

    async def unlock_dependents(self, user_id: UUID, skill_id: UUID) -> list[UUID]:
        """Open the locked skills whose requirements are all done now. Returns their ids."""
        dependents = (
            await self.session.scalars(
                select(SkillEdge.skill_id).where(SkillEdge.requires_skill_id == skill_id)
            )
        ).all()
        unlocked: list[UUID] = []
        for dependent in dependents:
            required = select(SkillEdge.requires_skill_id).where(SkillEdge.skill_id == dependent)
            statuses = (
                await self.session.scalars(
                    select(UserSkill.status).where(
                        UserSkill.user_id == user_id, UserSkill.skill_id.in_(required)
                    )
                )
            ).all()
            if all(status == "done" for status in statuses):
                result = await self.session.execute(
                    update(UserSkill)
                    .where(
                        UserSkill.user_id == user_id,
                        UserSkill.skill_id == dependent,
                        UserSkill.status == "locked",
                    )
                    .values(status="open")
                    .returning(UserSkill.skill_id)
                )
                if result.first() is not None:
                    unlocked.append(dependent)
        return unlocked
