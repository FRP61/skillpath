import math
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
CONTENT_SLOTS = 10  # of the candidates, how many may get in for what their transcript says
MIN_MENTIONS = 3  # chunks of a transcript; fewer is a passing remark
MENTIONS_SHOWN = 6
# Postgres keeps 32 compiled regular expressions; with more words the search gets ten times slower.
MAX_TERMS = 24
NO_MATCH_NOTE = (
    "We don't have a lecture that teaches this skill well. This one may be only loosely related."
)


class NoVideosAvailableError(Exception):
    pass


class VideoNotAvailableError(Exception):
    pass


def _picks(
    choice: VideoChoice | None, candidates: list[Candidate]
) -> tuple[list[tuple[Candidate, str]], bool]:
    """The model's picks (numbers from our list only, once each), filled up to three with the next
    closest videos, so there is something to switch to. None means there was no model to ask.
    The flag is False when the model answered with an empty list: every video then says so."""
    picked: list[tuple[Candidate, str]] = []
    seen: set[int] = set()
    for pick in choice.ranked if choice else []:
        if 1 <= pick.number <= len(candidates) and pick.number not in seen:
            seen.add(pick.number)
            picked.append((candidates[pick.number - 1], pick.reason))
    matched = choice is None or bool(choice.ranked)  # wrong numbers are not a verdict
    reason = "" if matched else NO_MATCH_NOTE
    rest = [(c, reason) for i, c in enumerate(candidates, start=1) if i not in seen]
    return (picked + rest)[:MAX_SUGGESTIONS], matched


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


def skill_terms(name: str, description: str) -> list[str]:
    """The words to look for in transcripts: the name's first, then the description's."""
    found = dict.fromkeys(words(f"{name} {description}"))
    return [w for w in found if w not in GENERIC_WORDS][:MAX_TERMS]


def rare_mentions(
    mentions: dict[str, set[UUID]], transcripts: int
) -> dict[UUID, tuple[float, list[str]]]:
    """Per video, how much its transcript says about the skill, and in which words (rarest first).
    A word that more than a quarter of the transcripts say tells them apart badly and is dropped."""
    found: dict[UUID, tuple[float, list[str]]] = {}
    for term, videos in sorted(mentions.items(), key=lambda item: (len(item[1]), item[0])):
        if len(videos) * 4 > transcripts:
            continue
        for video_id in videos:
            score, terms = found.get(video_id, (0.0, []))
            found[video_id] = (score + math.log(transcripts / len(videos)), [*terms, term])
    return found


def shortlist(
    candidates: list[Candidate],
    name: str,
    description: str,
    content: dict[UUID, tuple[float, list[str]]],
    limit: int,
) -> list[Candidate]:
    """The closest titles, with up to CONTENT_SLOTS places for lectures whose title does not show
    that they cover the skill ("Et Cetera") but whose transcript does."""
    by_title = closest_candidates(candidates, name, description, len(candidates))
    head = by_title[: max(limit - CONTENT_SLOTS, 0)]
    rest = by_title[len(head) :]
    by_content = sorted(
        (c for c in rest if c.video.id in content), key=lambda c: -content[c.video.id][0]
    )[:CONTENT_SLOTS]
    chosen = {c.video.id for c in by_content}
    return (head + by_content + [c for c in rest if c.video.id not in chosen])[:limit]


async def suggest_videos(
    user: User, skill_id: UUID, db: AsyncSession, gateway: AIGateway
) -> SuggestionsResponse | None:
    """None means the skill does not exist or is not the user's."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    await _require_unlocked(db, user, skill.id)
    videos = VideosRepo(db)
    available = await videos.list_candidates()
    if not available:
        raise NoVideosAvailableError
    terms = skill_terms(skill.name, skill.description)
    content = rare_mentions(
        await videos.term_mentions(terms, MIN_MENTIONS),
        sum(c.has_transcript for c in available),
    )
    candidates = shortlist(available, skill.name, skill.description, content, MAX_CANDIDATES)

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
                        "mentions": content.get(c.video.id, (0, []))[1][:MENTIONS_SHOWN],
                    }
                    for c in candidates
                ],
            ),
            response_model=VideoChoice,
            cache_parts={
                "skill": skill.name.casefold(),
                "description": skill.description,
                "candidates": [c.video.youtube_id for c in candidates],
                "mentions": [content.get(c.video.id, (0, []))[1] for c in candidates],
            },
        )
    except AIUnavailableError:
        # Ranking is a nicety: without AI (and without a cached ranking) offer the candidates in
        # their own order, so the lesson still works.
        choice = None
    picked, matched = _picks(choice, candidates)

    # Read after the AI call: the student may have chosen while we waited.
    skill_videos = SkillVideosRepo(db)
    existing = await skill_videos.get(skill.id)
    first = picked[0][0].video.id
    chosen_by = "ai" if matched else "nearest"
    if existing is None:  # the lesson works at once; the student can switch to another one
        await skill_videos.choose_if_absent(skill.id, first, chosen_by)
    elif await videos.get_embeddable(existing.video_id) is None:
        await skill_videos.choose(skill.id, first, chosen_by)  # the old choice was withdrawn
    elif existing.chosen_by != "user" and choice:  # keep the video, update the note on it
        ranked = {
            candidates[p.number - 1].video.id
            for p in choice.ranked
            if 1 <= p.number <= len(candidates)
        }
        if not matched:
            await skill_videos.choose(skill.id, existing.video_id, "nearest")
        elif existing.video_id in ranked:
            await skill_videos.choose(skill.id, existing.video_id, "ai")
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
