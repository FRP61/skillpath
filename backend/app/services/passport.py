import secrets
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.game import level_for
from app.models.user import User
from app.repositories.passport import PassportRepo
from app.repositories.xp import XpRepo
from app.schemas.passport import PassportLink, PassportView, ProvenGoal, ProvenSkill


async def make_link(user: User, name: str | None, db: AsyncSession) -> PassportLink:
    passport = await PassportRepo(db).upsert(user.id, secrets.token_urlsafe(32), name)
    return PassportLink(token=passport.token, name=passport.name)


async def revoke_link(user: User, db: AsyncSession) -> None:
    await PassportRepo(db).delete(user.id)


async def view(token: str, db: AsyncSession) -> PassportView | None:
    """What a stranger with the link sees: only skills with evidence, no ids, no answers."""
    repo = PassportRepo(db)
    passport = await repo.by_token(token)
    if passport is None:
        return None
    owner = passport.user_id
    passed = await repo.passed_quizzes(owner)
    scores = await repo.quiz_scores(owner)
    practice = await repo.passed_practice(owner)
    goals: dict[UUID, ProvenGoal] = {}
    for goal_id, goal_text, skill_id, name in await repo.skills(owner):
        if skill_id not in passed and skill_id not in practice:
            continue
        correct, total = scores.get(skill_id, (None, None)) if skill_id in passed else (None, None)
        goals.setdefault(goal_id, ProvenGoal(goal=goal_text, skills=[])).skills.append(
            ProvenSkill(
                name=name,
                passed_on=passed[skill_id].date() if skill_id in passed else None,
                quiz_correct=correct,
                quiz_total=total,
                practice_passed=skill_id in practice,
            )
        )
    xp = await XpRepo(db).total(owner)
    return PassportView(name=passport.name, level=level_for(xp), xp=xp, goals=list(goals.values()))
