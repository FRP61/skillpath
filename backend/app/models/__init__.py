# Importing the models registers them on Base.metadata (used by Alembic).
from app.models.goal import Goal
from app.models.skill import Skill, SkillEdge, UserSkill
from app.models.user import User

__all__ = ["Goal", "Skill", "SkillEdge", "User", "UserSkill"]
