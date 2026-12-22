from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import ExplainOutput
from app.ai.prompts.explain_v1 import PROMPT_VERSION, build_messages
from app.models.skill import UserSkill
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.sources import SegmentIn, SkillVideosRepo, VideosRepo
from app.schemas.explain import ExplainResponse, Gap
from app.services.errors import SkillLockedError
from app.services.lesson import NoVideoChosenError
from app.services.quiz import pick_excerpts


async def explain_back(
    user: User, skill_id: UUID, explanation: str, db: AsyncSession, gateway: AIGateway
) -> ExplainResponse | None:
    """None means the skill does not exist or is not the user's. Nothing is stored."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    progress = await db.get(UserSkill, (user.id, skill.id))
    if progress is None or progress.status == "locked":
        raise SkillLockedError
    chosen = await SkillVideosRepo(db).get(skill.id)
    video = await VideosRepo(db).get_candidate(chosen.video_id) if chosen else None
    if video is None:
        raise NoVideoChosenError

    segments = [
        SegmentIn(s.start_seconds, s.end_seconds, s.text)
        for s in await VideosRepo(db).get_transcript(video.video.id)
    ]
    excerpts = pick_excerpts(segments, f"{skill.name} {skill.description}")
    output = await gateway.generate(
        task="explain",
        prompt_version=PROMPT_VERSION,
        messages=build_messages(
            skill.name, video.video.title, [e.text for e in excerpts], explanation
        ),
        response_model=ExplainOutput,
        cache_parts={},
        cache=False,  # the review answers the student's own words: keep it out of the shared cache
    )
    # The model gives excerpt numbers; the times come from the transcript.
    return ExplainResponse(
        verdict=output.verdict,
        got_right=output.got_right,
        gaps=[
            Gap(
                point=g.point,
                start_seconds=int(excerpts[g.source - 1].start_seconds)
                if g.source is not None and 1 <= g.source <= len(excerpts)
                else None,
            )
            for g in output.gaps
        ],
        next_step=output.next_step,
    )
