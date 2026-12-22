import hashlib
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import RoadmapOutput
from app.ai.prompts.roadmap_v1 import JOB_PROMPT_VERSION, PROMPT_VERSION, build_messages
from app.models.user import User
from app.repositories.goals import GoalsRepo, NewSkill
from app.schemas.goals import GoalCreate, RoadmapResponse, RoadmapSkillDTO

DOUBLE_SUBMIT_SECONDS = 60


async def create_goal(
    user: User, payload: GoalCreate, db: AsyncSession, gateway: AIGateway
) -> UUID:
    goals = GoalsRepo(db)

    # One request at a time per user and goal, so a double click cannot start two AI calls.
    posting = payload.job_posting
    posting_hash = (
        hashlib.sha256(" ".join(posting.split()).encode()).hexdigest() if posting else None
    )
    lock_key = f"{user.id}:{payload.level}:{payload.text}:{posting_hash}"
    await db.execute(select(func.pg_advisory_xact_lock(func.hashtext(lock_key))))
    # created_at is the start of the transaction that saved the goal, so the 60 s window
    # counts from when that request began, not from when the AI answered.
    existing = await goals.find_recent(
        user.id, payload.text, payload.level, DOUBLE_SUBMIT_SECONDS, posting_hash
    )
    if existing:
        return existing.id

    # The goal is saved only after the AI answer is valid, so a failed call saves nothing.
    # Same goal in another case or spacing should reuse the cached roadmap.
    cache_parts = {"goal": " ".join(payload.text.split()).casefold(), "level": payload.level}
    if posting_hash:
        cache_parts["posting"] = posting_hash
    output = await gateway.generate(
        task="roadmap",
        prompt_version=JOB_PROMPT_VERSION if posting else PROMPT_VERSION,
        messages=build_messages(payload.text, payload.level, posting),
        response_model=RoadmapOutput,
        cache_parts=cache_parts,
    )
    goal = await goals.create(user.id, payload.text, payload.level, posting_hash)
    await goals.add_roadmap(
        goal.id, [NewSkill(s.name, s.description, s.requires) for s in output.skills]
    )
    return goal.id


async def get_roadmap(user: User, goal_id: UUID, db: AsyncSession) -> RoadmapResponse | None:
    goals = GoalsRepo(db)
    goal = await goals.get(goal_id, user.id)
    if goal is None:
        return None
    rows = await goals.get_roadmap(goal_id, user.id)
    return RoadmapResponse(
        goal_id=goal.id,
        goal=goal.text,
        skills=[
            RoadmapSkillDTO(
                id=r.id,
                name=r.name,
                description=r.description,
                status=r.status,
                requires=r.requires,
                practice_done=r.practice_done,
            )
            for r in rows
        ],
    )
