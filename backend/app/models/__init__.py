# Importing the models registers them on Base.metadata (used by Alembic).
from app.models.ai_cache import AICacheEntry
from app.models.goal import Goal
from app.models.skill import Skill, SkillEdge, UserSkill
from app.models.user import User

__all__ = ["AICacheEntry", "Goal", "Skill", "SkillEdge", "User", "UserSkill"]
