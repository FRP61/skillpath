from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway, AIUnavailableError
from app.ai.outputs import VideoChoice
from app.ai.prompts.videos_v1 import PROMPT_VERSION, build_messages
from app.models.skill import UserSkill
from app.models.user import User
from app.repositories.goals import GoalsRepo
from app.repositories.sources import Candidate, SkillVideosRepo, VideosRepo
from app.schemas.videos import ChosenVideo, SuggestionsResponse, VideoDTO
from app.services.errors import SkillLockedError
from app.tutor.retrieval import words

MAX_CANDIDATES = 40
MAX_SUGGESTIONS = 3


class NoVideosAvailableError(Exception):
    pass


class VideoNotAvailableError(Exception):
    pass


def _picks(choice: VideoChoice, candidates: list[Candidate]) -> list[tuple[Candidate, str]]:
    """Keep only numbers that exist in the list we showed, once each, at most three."""
    picked: list[tuple[Candidate, str]] = []
    seen: set[int] = set()
    for pick in choice.ranked:
        if 1 <= pick.number <= len(candidates) and pick.number not in seen:
            seen.add(pick.number)
            picked.append((candidates[pick.number - 1], pick.reason))
    if not picked:  # the model returned nothing usable: offer the first candidates instead
        picked = [(c, "") for c in candidates]
    return picked[:MAX_SUGGESTIONS]


async def _require_unlocked(db: AsyncSession, user: User, skill_id: UUID) -> None:
    """Prerequisites first: a locked skill has no video suggestion and no video choice."""
    progress = await db.get(UserSkill, (user.id, skill_id))
    if progress is None or progress.status == "locked":
        raise SkillLockedError


def video_dto(candidate: Candidate, reason: str) -> VideoDTO:
    video, source = candidate.video, candidate.source
    return VideoDTO(
        id=video.id,
        youtube_id=video.youtube_id,
        title=video.title,
        duration_seconds=video.duration_seconds,
        source_name=source.name,
        source_url=source.url,
        licence=source.licence,
        has_transcript=candidate.has_transcript,
        reason=reason,
    )


# Words that fit almost any lecture title or skill description, so they say nothing.
GENERIC_WORDS = frozenset(words("introduction basics fundamentals lecture course learn using"))


def closest_candidates(
    candidates: list[Candidate], name: str, description: str, limit: int
) -> list[Candidate]:
    """The `limit` videos whose title or course shares the most words with the skill. The AI ranks
    only these, so a lecture about the skill must be among them. The skill's name counts for more
    than its description. Equal scores keep their order.
    shortcut: word overlap on titles; use the transcripts too when titles stop being enough."""
    named = set(words(name)) - GENERIC_WORDS
    described = set(words(description)) - GENERIC_WORDS - named

    # Some playlists repeat the course name in every title; such a word must not count twice.
    titles: dict[str, list[set[str]]] = {}
    for candidate in candidates:
        titles.setdefault(candidate.source.name, []).append(set(words(candidate.video.title)))
    repeated = {
        source: set.intersection(set(words(source)), *found)
        for source, found in titles.items()
        if len(found) > 1
    }

    def score(candidate: Candidate) -> int:
        title = set(words(candidate.video.title)) - repeated.get(candidate.source.name, set())
        course = set(words(candidate.source.name))
        return 4 * len(named & title) + 2 * len(named & course) + len(described & title)

    return sorted(candidates, key=score, reverse=True)[:limit]  # sorted() is stable


async def suggest_videos(
    user: User, skill_id: UUID, db: AsyncSession, gateway: AIGateway
) -> SuggestionsResponse | None:
    """None means the skill does not exist or is not the user's."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    await _require_unlocked(db, user, skill.id)
    candidates = closest_candidates(
        await VideosRepo(db).list_candidates(), skill.name, skill.description, MAX_CANDIDATES
    )
    if not candidates:
        raise NoVideosAvailableError

    try:
        choice = await gateway.generate(
            task="video_rank",
            prompt_version=PROMPT_VERSION,
            messages=build_messages(
                skill.name,
                skill.description,
                [
                    {
                        "title": c.video.title,
                        "source": c.source.name,
                        "minutes": round(c.video.duration_seconds / 60),
                        "has_transcript": c.has_transcript,
                    }
                    for c in candidates
                ],
            ),
            response_model=VideoChoice,
            cache_parts={
                "skill": skill.name.casefold(),
                "description": skill.description,
                "candidates": [c.video.youtube_id for c in candidates],
            },
        )
    except AIUnavailableError:
        # Ranking is a nicety: without AI (and without a cached ranking) offer the candidates in
        # their own order, so the lesson still works.
        choice = VideoChoice(ranked=[])
    picked = _picks(choice, candidates)

    # Read after the AI call: the student may have chosen while we waited.
    skill_videos = SkillVideosRepo(db)
    existing = await skill_videos.get(skill.id)
    first = picked[0][0].video.id
    if existing is None:  # the lesson works at once; the student can switch to another one
        await skill_videos.choose_if_absent(skill.id, first, "ai")
    elif await VideosRepo(db).get_embeddable(existing.video_id) is None:
        await skill_videos.choose(skill.id, first, "ai")  # the old choice was withdrawn
    chosen = (await skill_videos.get(skill.id)).video_id
    return SuggestionsResponse(
        skill_id=skill.id, videos=[video_dto(c, r) for c, r in picked], chosen_video_id=chosen
    )


async def choose_video(
    user: User, skill_id: UUID, video_id: UUID, db: AsyncSession
) -> ChosenVideo | None:
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    await _require_unlocked(db, user, skill.id)
    if await VideosRepo(db).get_embeddable(video_id) is None:
        raise VideoNotAvailableError
    await SkillVideosRepo(db).choose(skill.id, video_id, "user")
    return ChosenVideo(skill_id=skill.id, video_id=video_id)
