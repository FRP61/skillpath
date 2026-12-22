import json
import math
from typing import Annotated
from uuid import UUID

from pydantic import Field, create_model
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway, AIInvalidOutputError
from app.ai.outputs import HomeworkOutput, ReviewOutput, Verdict
from app.ai.prompts.homework_v1 import REVIEW_VERSION, TASK_VERSION, review_messages, task_messages
from app.models.goal import Goal
from app.models.homework import Homework
from app.models.skill import UserSkill
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.homework import HomeworkRepo
from app.repositories.xp import XpRepo
from app.schemas.homework import CriterionResult, HomeworkView, ReviewResponse
from app.services.errors import SkillLockedError
from app.services.tutor import RateLimitedError

XP_HOMEWORK = 30
SUBMISSIONS_PER_HOUR = 10
WINDOW_SECONDS = 3600


def _review_model(criteria: int) -> type[ReviewOutput]:
    """ReviewOutput that demands exactly one verdict per criterion, so a wrong count is retried
    by the gateway and never cached."""
    verdicts = Annotated[list[Verdict], Field(min_length=criteria, max_length=criteria)]
    return create_model("ExactReview", __base__=ReviewOutput, criteria=(verdicts, ...))


async def _view(db: AsyncSession, user: User, homework: Homework) -> HomeworkView:
    attempts, done = await HomeworkRepo(db).stats(homework.id, user.id)
    return HomeworkView(
        id=homework.id,
        skill_id=homework.skill_id,
        practice_done=done,
        attempts=attempts,
        **json.loads(homework.content),
    )


async def get_or_create_homework(
    user: User, skill_id: UUID, db: AsyncSession, gateway: AIGateway
) -> HomeworkView | None:
    """None means the skill does not exist or is not the user's."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    progress = await db.get(UserSkill, (user.id, skill.id))
    if progress is None or progress.status == "locked":
        raise SkillLockedError
    repo = HomeworkRepo(db)
    await repo.lock(f"homework:{skill.id}")  # two requests ask the AI once
    existing = await repo.get_by_skill(skill.id)
    if existing is None:
        goal = await db.get(Goal, skill.goal_id)
        output = await gateway.generate(
            task="homework",
            prompt_version=TASK_VERSION,
            messages=task_messages(skill.name, skill.description, goal.level),
            response_model=HomeworkOutput,
            cache_parts={
                "skill": skill.name.casefold(),
                "description": skill.description,
                "level": goal.level,
            },
        )
        existing = await repo.create_if_absent(skill.id, output.model_dump_json())
    return await _view(db, user, existing)


async def submit(
    user: User, homework_id: UUID, kind: str, content: str, db: AsyncSession, gateway: AIGateway
) -> ReviewResponse | None:
    """None means the task does not exist or is not the user's."""
    repo = HomeworkRepo(db)
    homework = await repo.get_for_user(homework_id, user.id)
    if homework is None:
        return None
    await repo.lock(f"homework-submit:{user.id}")  # parallel requests cannot all pass the limit
    count, wait = await repo.recent_submissions(user.id, WINDOW_SECONDS)
    if count >= SUBMISSIONS_PER_HOUR:
        raise RateLimitedError(max(1, math.ceil(wait or 1)))

    task = json.loads(homework.content)
    output = await gateway.generate(
        task="homework_review",
        prompt_version=REVIEW_VERSION,
        messages=review_messages(task["task"], task["criteria"], kind, content),
        response_model=_review_model(len(task["criteria"])),
        cache_parts={"homework": str(homework.id), "kind": kind, "submission": content},
        cache=False,  # the review quotes the student's answer: keep it out of the shared cache
    )
    if len(output.criteria) != len(task["criteria"]):
        raise AIInvalidOutputError("the review has a different number of verdicts than criteria")

    passed = all(v.met for v in output.criteria)
    review = ReviewResponse(
        passed=passed,
        criteria=[
            CriterionResult(criterion=c, met=v.met, comment=v.comment)
            for c, v in zip(task["criteria"], output.criteria, strict=True)
        ],
        summary=output.summary,
        next_step=output.next_step,
        xp_earned=0,
    )
    if passed and await XpRepo(db).award(user.id, "homework", str(homework.id), XP_HOMEWORK):
        review.xp_earned = XP_HOMEWORK
    await repo.add_submission(homework.id, user.id, kind, content, review.model_dump_json(), passed)
    return review
