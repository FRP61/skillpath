from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.skill import UserSkill
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.sources import SkillVideosRepo, VideosRepo
from app.schemas.lesson import LessonResponse
from app.services.videos import video_dto


class NoVideoChosenError(Exception):
    pass


async def get_lesson(user: User, skill_id: UUID, db: AsyncSession) -> LessonResponse | None:
    """None means the skill does not exist or is not the user's."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    chosen = await SkillVideosRepo(db).get(skill.id)
    candidate = await VideosRepo(db).get_candidate(chosen.video_id) if chosen else None
    if chosen is None or candidate is None:  # nothing chosen, or the video was withdrawn
        raise NoVideoChosenError
    progress = await db.get(UserSkill, (user.id, skill.id))
    if progress is None:  # a skill without the user's progress row is not the user's to open
        return None
    status = progress.status
    return LessonResponse(
        skill_id=skill.id,
        skill_name=skill.name,
        skill_description=skill.description,
        skill_status=status,
        chosen_by=chosen.chosen_by,
        video=video_dto(candidate, ""),
    )
