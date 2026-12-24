from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.gateway import AIGateway
from app.ai.outputs import CardsOutput
from app.ai.prompts.cards_v1 import PROMPT_VERSION, build_messages
from app.models.cards import Flashcard
from app.models.skill import UserSkill
from app.models.user import User
from app.repositories.cards import MISTAKE_POSITION, CardsRepo
from app.repositories.goals import GoalsRepo
from app.repositories.sources import SegmentIn, SkillVideosRepo, VideosRepo
from app.schemas.cards import CardView, DeckResponse, ReviewCard, ReviewQueue, ReviewResult
from app.services.errors import SkillLockedError
from app.services.quiz import pick_excerpts
from app.srs import next_review

QUEUE_LIMIT = 20


def _deck_response(skill_id: UUID, cards: list[Flashcard]) -> DeckResponse:
    return DeckResponse(
        skill_id=skill_id, cards=[CardView(id=c.id, front=c.front, back=c.back) for c in cards]
    )


async def get_or_create_deck(
    user: User, skill_id: UUID, db: AsyncSession, gateway: AIGateway
) -> DeckResponse | None:
    """None means the skill does not exist or is not the user's."""
    skill = await GoalsRepo(db).get_skill(skill_id, user.id)
    if skill is None:
        return None
    progress = await db.get(UserSkill, (user.id, skill.id))
    if progress is None or progress.status == "locked":
        raise SkillLockedError
    cards = CardsRepo(db)
    await cards.lock_skill(skill.id)
    existing = await cards.deck(skill.id)
    if any(card.position < MISTAKE_POSITION for card in existing):  # the AI deck is there
        return _deck_response(skill.id, existing)

    chosen = await SkillVideosRepo(db).get(skill.id)
    video = await VideosRepo(db).get_candidate(chosen.video_id) if chosen else None
    excerpts = []
    if video:
        segments = [
            SegmentIn(s.start_seconds, s.end_seconds, s.text)
            for s in await VideosRepo(db).get_transcript(video.video.id)
        ]
        excerpts = pick_excerpts(segments, f"{skill.name} {skill.description}")
    output = await gateway.generate(
        task="cards",
        prompt_version=PROMPT_VERSION,
        messages=build_messages(
            skill.name,
            skill.description,
            video.video.title if video else None,
            [e.text for e in excerpts],
        ),
        response_model=CardsOutput,
        cache_parts={
            "skill": skill.name.casefold(),
            "description": skill.description,
            "video": video.video.youtube_id if video else "",
            "excerpts": "|".join(f"{e.start_seconds}:{e.text}" for e in excerpts),
        },
    )
    await cards.add_deck(skill.id, [(c.front, c.back) for c in output.cards])
    return _deck_response(skill.id, await cards.deck(skill.id))


async def review_queue(user: User, db: AsyncSession) -> ReviewQueue:
    now = datetime.now(UTC)
    repo = CardsRepo(db)
    rows = await repo.due(user.id, now, QUEUE_LIMIT)
    return ReviewQueue(
        cards=[
            ReviewCard(id=c.id, front=c.front, back=c.back, skill_name=name) for c, name, _ in rows
        ],
        due_count=await repo.due_count(user.id, now),
    )


async def review_card(
    user: User, card_id: UUID, known: bool, db: AsyncSession
) -> ReviewResult | None:
    """None means the card does not exist or is not the user's."""
    repo = CardsRepo(db)
    if await repo.get_for_user(card_id, user.id) is None:
        return None
    now = datetime.now(UTC)
    last = await repo.review_of(user.id, card_id)
    # Only new and due cards are offered, so this is a request sent twice: change nothing.
    if last and last.due_at > now:
        return ReviewResult(box=last.box, due_at=last.due_at)
    box, due_at = next_review(last.box if last else None, known, now)
    await repo.save_review(user.id, card_id, box, due_at)
    return ReviewResult(box=box, due_at=due_at)
