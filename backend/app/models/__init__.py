# Importing the models registers them on Base.metadata (used by Alembic).
from app.models.ai_cache import AICacheEntry
from app.models.ai_call import AiCall
from app.models.cards import CardReview, Flashcard
from app.models.goal import Goal
from app.models.homework import Homework, HomeworkSubmission
from app.models.level_test import LevelTest
from app.models.passport import Passport
from app.models.placement import Placement
from app.models.quiz import Quiz, QuizAnswer
from app.models.skill import Skill, SkillEdge, SkillVideo, UserSkill
from app.models.tutor import TutorMessage
from app.models.user import User
from app.models.video import Source, TranscriptSegment, Video
from app.models.xp import XpEvent

__all__ = [
    "AICacheEntry",
    "AiCall",
    "CardReview",
    "Flashcard",
    "Goal",
    "Homework",
    "HomeworkSubmission",
    "LevelTest",
    "Passport",
    "Placement",
    "Quiz",
    "QuizAnswer",
    "Skill",
    "SkillEdge",
    "SkillVideo",
    "Source",
    "TranscriptSegment",
    "TutorMessage",
    "User",
    "UserSkill",
    "Video",
    "XpEvent",
]
