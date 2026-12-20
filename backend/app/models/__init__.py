# Importing the models registers them on Base.metadata (used by Alembic).
from app.models.ai_cache import AICacheEntry
from app.models.goal import Goal
from app.models.skill import Skill, SkillEdge, SkillVideo, UserSkill
from app.models.tutor import TutorMessage
from app.models.user import User
from app.models.video import Source, TranscriptSegment, Video

__all__ = [
    "AICacheEntry",
    "Goal",
    "Skill",
    "SkillEdge",
    "SkillVideo",
    "Source",
    "TranscriptSegment",
    "TutorMessage",
    "User",
    "UserSkill",
    "Video",
]
