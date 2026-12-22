import hashlib
import math
import re
from datetime import timedelta
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import TutorAnswer
from app.ai.prompts.tutor_v1 import PROMPT_VERSION, build_messages
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.sources import SegmentIn, SkillVideosRepo, VideosRepo
from app.repositories.tutor import TutorRepo
from app.schemas.tutor import LANGUAGES, Citation, Language, TutorResponse
from app.services.lesson import NoVideoChosenError
from app.tutor.retrieval import retrieve

TUTOR_LIMIT_PER_HOUR = 30
WINDOW = timedelta(hours=1)
EXCERPTS = 5
# A standalone "[2]" (ASCII digits only): not "arr[0]", not "x][1]"; fine next to CJK text.
MARKER = re.compile(r"\s*(?<![A-Za-z0-9_\]])\[([0-9]+)\]")


def _mostly_latin(text: str) -> bool:
    letters = [c for c in text if c.isalpha()]
    return not letters or sum(c.isascii() for c in letters) * 2 >= len(letters)


class RateLimitedError(Exception):
    def __init__(self, retry_after_seconds: int) -> None:
        super().__init__(f"rate limited, retry after {retry_after_seconds}s")
        self.retry_after_seconds = retry_after_seconds


async def ask_tutor(
    user: User,
    skill_id: UUID,
    question: str,
    db: AsyncSession,
    gateway: AIGateway,
    language: Language = "en",
) -> TutorResponse | None:
    """None means the skill does not exist or is not the user's."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    chosen = await SkillVideosRepo(db).get(skill.id)
    video = await VideosRepo(db).get_candidate(chosen.video_id) if chosen else None
    if video is None:
        raise NoVideoChosenError

    tutor = TutorRepo(db)
    await tutor.lock_user(user.id)
    count, wait = await tutor.recent(user.id, WINDOW)
    if count >= TUTOR_LIMIT_PER_HOUR:
        raise RateLimitedError(max(1, math.ceil(wait if wait is not None else 60)))

    segments = [
        SegmentIn(s.start_seconds, s.end_seconds, s.text)
        for s in await VideosRepo(db).get_transcript(video.video.id)
    ]
    excerpts = retrieve(segments, question, EXCERPTS)
    if not excerpts and not _mostly_latin(question):
        # The subtitles are English, so a question in another script matches no word. Look for
        # the skill's own words instead; if even those match nothing, the answer says so.
        excerpts = retrieve(segments, f"{skill.name} {skill.description}", EXCERPTS)

    result = await gateway.generate(
        task="tutor",
        prompt_version=PROMPT_VERSION,
        messages=build_messages(
            skill.name, video.video.title, [e.text for e in excerpts], question, LANGUAGES[language]
        ),
        response_model=TutorAnswer,
        cache_parts={
            "video": video.video.youtube_id,
            "skill": skill.name.casefold(),
            "question": " ".join(question.split()).casefold(),
            "language": language,
            # Source numbers refer to these excerpts: a new transcript must not reuse the answer.
            "excerpts": _fingerprint(excerpts),
        },
    )
    response = _build_response(result, excerpts)
    await tutor.add(user.id, skill.id)  # only answered questions count for the limit
    return response


def _fingerprint(excerpts: list[SegmentIn]) -> str:
    joined = "\n".join(f"{e.start_seconds}|{e.text}" for e in excerpts)
    return hashlib.sha256(joined.encode()).hexdigest()


def _build_response(result: TutorAnswer, excerpts: list[SegmentIn]) -> TutorResponse:
    """Timestamps come from the transcript, never from the model."""
    valid = [n for n in dict.fromkeys(result.sources) if 1 <= n <= len(excerpts)]
    # Drop markers that point at nothing, so the text never promises a source we do not have.
    answer = MARKER.sub(lambda m: m.group(0) if int(m.group(1)) in valid else "", result.answer)
    citations = [
        Citation(
            number=n,
            start_seconds=int(excerpts[n - 1].start_seconds),
            end_seconds=int(excerpts[n - 1].end_seconds),
            quote=excerpts[n - 1].text[:300],
        )
        for n in valid
    ]
    return TutorResponse(answer=answer, from_source=bool(citations), citations=citations)
