"""Skip what you already know: two questions per skill; both right marks the skill done."""

import json
from uuid import UUID

from pydantic import model_validator
from sqlalchemy import func
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import PlacementOutput
from app.ai.prompts.placement_v1 import PROMPT_VERSION, build_messages
from app.models.placement import Placement
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.placement import PlacementRepo
from app.repositories.quizzes import QuizzesRepo
from app.schemas.placement import PlacementQuestionView, PlacementResult, PlacementView
from app.services.quiz import InvalidAnswerError

MAX_SKILLS = 6
PER_SKILL = 2


class NothingToPlaceError(Exception):
    pass


class AlreadySubmittedError(Exception):
    pass


def _exact_model(skills: int) -> type[PlacementOutput]:
    """PlacementOutput that demands two questions for each skill, so the gateway retries."""
    wanted = sorted(list(range(1, skills + 1)) * PER_SKILL)

    class ExactPlacement(PlacementOutput):
        @model_validator(mode="after")
        def two_each(self) -> "ExactPlacement":
            if sorted(q.skill for q in self.questions) != wanted:
                raise ValueError(f"write exactly {PER_SKILL} questions for each of {skills} skills")
            return self

    return ExactPlacement


def _view(placement: Placement) -> PlacementView:
    content = json.loads(placement.content)
    return PlacementView(
        placement_id=placement.id,
        submitted=placement.submitted_at is not None,
        questions=[PlacementQuestionView(**q) for q in content["questions"]],  # drops the answers
        skipped_skill_ids=content.get("skipped", []),
    )


async def get_or_create(
    user: User, goal_id: UUID, db: AsyncSession, gateway: AIGateway
) -> PlacementView | None:
    """None means the goal does not exist or is not the user's."""
    goals = GoalsRepo(db)
    if await goals.get(goal_id, user.id) is None:
        return None
    repo = PlacementRepo(db)
    await repo.lock(f"placement:{goal_id}")  # two requests ask the AI once
    if existing := await repo.get_by_goal(goal_id):
        return _view(existing)
    todo = [r for r in await goals.get_roadmap(goal_id, user.id) if r.status != "done"]
    skills = todo[:MAX_SKILLS]
    if not skills:
        raise NothingToPlaceError
    output = await gateway.generate(
        task="placement",
        prompt_version=PROMPT_VERSION,
        messages=build_messages([(s.name, s.description) for s in skills]),
        response_model=_exact_model(len(skills)),
        cache_parts={"skills": [f"{s.name}: {s.description}" for s in skills]},
    )
    questions = []
    for q in sorted(output.questions, key=lambda q: q.skill):
        options, correct_index = q.mixed()
        questions.append(
            {
                "skill_id": str(skills[q.skill - 1].id),
                "skill_name": skills[q.skill - 1].name,
                "prompt": q.prompt,
                "options": options,
                "correct_index": correct_index,
            }
        )
    return _view(await repo.add(goal_id, json.dumps({"questions": questions})))


async def submit(
    user: User, placement_id: UUID, answers: list[int], db: AsyncSession
) -> PlacementResult | None:
    """None means the test does not exist or is not the user's. It is taken once."""
    repo = PlacementRepo(db)
    placement = await repo.get_for_user(placement_id, user.id)
    if placement is None:
        return None
    await QuizzesRepo(db).lock_user(user.id)  # unlocking must not race a quiz answer
    await db.refresh(placement)
    if placement.submitted_at is not None:
        raise AlreadySubmittedError
    content = json.loads(placement.content)
    questions = content["questions"]
    if len(answers) != len(questions) or not all(
        0 <= a < len(q["options"]) for a, q in zip(answers, questions, strict=True)
    ):
        raise InvalidAnswerError

    known: dict[UUID, bool] = {}
    for answer, q in zip(answers, questions, strict=True):
        skill = UUID(q["skill_id"])
        known[skill] = known.get(skill, True) and answer == q["correct_index"]

    goals = GoalsRepo(db)
    skipped: list[UUID] = []
    unlocked: list[UUID] = []
    while True:  # a skip can open another known skill, whatever the order in the map
        rows = await goals.get_roadmap(placement.goal_id, user.id)
        ready = [r.id for r in rows if r.status == "open" and known.get(r.id)]
        if not ready:
            break
        for skill_id in ready:
            await goals.mark_done(user.id, skill_id)
            unlocked += await goals.unlock_dependents(user.id, skill_id)
            skipped.append(skill_id)

    content["skipped"] = [str(s) for s in skipped]
    placement.content = json.dumps(content)
    placement.submitted_at = func.now()
    await db.flush()
    still_open = [s for s in unlocked if s not in skipped]
    return PlacementResult(skipped_skill_ids=skipped, unlocked_skill_ids=still_open)
