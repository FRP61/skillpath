from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.models.skill import SkillStatus
from app.schemas.videos import VideoDTO


class LessonResponse(BaseModel):
    skill_id: UUID
    skill_name: str
    skill_description: str
    skill_status: SkillStatus
    chosen_by: Literal["ai", "user"]
    video: VideoDTO
