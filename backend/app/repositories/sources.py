from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID

from sqlalchemy import delete, exists, func, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.skill import SkillVideo
from app.models.video import Source, TranscriptSegment, Video


@dataclass
class Candidate:
    video: Video
    source: Source
    has_transcript: bool


@dataclass
class SegmentIn:
    start_seconds: float
    end_seconds: float
    text: str


class SourcesRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def upsert(
        self, *, key: str, name: str, licence: str, url: str, youtube_playlist_id: str | None = None
    ) -> Source:
        values = {
            "key": key,
            "name": name,
            "licence": licence,
            "url": url,
            "youtube_playlist_id": youtube_playlist_id,
        }
        # A missing playlist must not erase one stored earlier.
        updates = {k: v for k, v in values.items() if v is not None}
        statement = (
            insert(Source)
            .values(**values)
            .on_conflict_do_update(index_elements=["key"], set_=updates)
            .returning(Source)
            .execution_options(populate_existing=True)  # refresh the object already in the session
        )
        return (await self.session.execute(statement)).scalar_one()

    async def list_all(self) -> list[Source]:
        return list((await self.session.scalars(select(Source).order_by(Source.key))).all())


class VideosRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def upsert(
        self,
        *,
        source_id: UUID,
        youtube_id: str,
        title: str,
        duration_seconds: int,
        embeddable: bool,
        keep_embeddable: bool = False,
        checked: bool = False,
    ) -> Video:
        values = {
            "source_id": source_id,
            "youtube_id": youtube_id,
            "title": title,
            "duration_seconds": duration_seconds,
            "embeddable": embeddable,
        }
        if checked:
            values["checked_at"] = func.now()
        # A video stays with the source that registered it first: a shared video must not
        # jump between sources (and change its licence credit) on every sync.
        skipped = {"source_id"} | ({"embeddable"} if keep_embeddable else set())
        updates = {k: v for k, v in values.items() if k not in skipped}
        statement = (
            insert(Video)
            .values(**values)
            .on_conflict_do_update(index_elements=["youtube_id"], set_=updates)
            .returning(Video)
            .execution_options(populate_existing=True)
        )
        return (await self.session.execute(statement)).scalar_one()

    async def get(self, video_id: UUID) -> Video | None:
        return await self.session.get(Video, video_id)

    async def mark_checked(self, video_id: UUID) -> None:
        await self.session.execute(
            update(Video).where(Video.id == video_id).values(checked_at=func.now())
        )
        video = await self.session.get(Video, video_id)
        await self.session.refresh(video)

    async def list_candidates(self) -> list[Candidate]:
        """Embeddable whitelisted videos: with transcript first, then by title. Stable order."""
        has_transcript = exists().where(TranscriptSegment.video_id == Video.id)
        query = (
            select(Video, Source, has_transcript)
            .join(Source, Source.id == Video.source_id)
            .where(Video.embeddable.is_(True))
            .order_by(has_transcript.desc(), Video.title, Video.youtube_id)
        )
        return [Candidate(v, s, bool(t)) for v, s, t in (await self.session.execute(query)).all()]

    async def term_mentions(self, terms: list[str], min_chunks: int) -> dict[str, set[UUID]]:
        """For each term, the videos that say it (or its plural) in at least `min_chunks` chunks.
        Terms must be plain words: they go into a regular expression."""
        # shortcut: scans every chunk, about 0.5 s for 41k; store per-video word counts if slow.
        query = text(
            r"select term, s.video_id from unnest(cast(:terms as text[])) as term "
            r"join transcript_segments s on s.text ~* ('\m' || term || 's?\M') "
            "group by term, s.video_id having count(*) >= :min_chunks"
        )
        rows = await self.session.execute(query, {"terms": terms, "min_chunks": min_chunks})
        found: dict[str, set[UUID]] = {}
        for term, video_id in rows:
            found.setdefault(term, set()).add(video_id)
        return found

    async def get_by_youtube_id(self, youtube_id: str) -> Video | None:
        return await self.session.scalar(select(Video).where(Video.youtube_id == youtube_id))

    async def get_candidate(self, video_id: UUID) -> Candidate | None:
        """One embeddable video with its source and transcript flag."""
        has_transcript = exists().where(TranscriptSegment.video_id == Video.id)
        query = (
            select(Video, Source, has_transcript)
            .join(Source, Source.id == Video.source_id)
            .where(Video.id == video_id, Video.embeddable.is_(True))
        )
        row = (await self.session.execute(query)).first()
        return Candidate(row[0], row[1], bool(row[2])) if row else None

    async def get_embeddable(self, video_id: UUID) -> Video | None:
        query = select(Video).where(Video.id == video_id, Video.embeddable.is_(True))
        return await self.session.scalar(query)

    async def count_for_source(self, source_id: UUID) -> int:
        query = select(func.count()).select_from(Video).where(Video.source_id == source_id)
        return (await self.session.execute(query)).scalar_one()

    async def needs_check(self, source_id: UUID, max_age: timedelta) -> bool:
        """True when the source has no videos yet or any video was not checked recently."""
        if await self.count_for_source(source_id) == 0:
            return True
        stale = select(Video.id).where(
            Video.source_id == source_id,
            (Video.checked_at.is_(None)) | (Video.checked_at < func.now() - max_age),
        )
        return (await self.session.scalar(stale.limit(1))) is not None

    async def mark_missing_unavailable(self, source_id: UUID, keep_ids: set[str]) -> None:
        """Videos no longer in the playlist are kept (a lesson may use them) but not offered."""
        await self.session.execute(
            update(Video)
            .where(Video.source_id == source_id, Video.youtube_id.not_in(keep_ids))
            .values(embeddable=False, checked_at=func.now())
        )

    async def replace_transcript(self, video_id: UUID, segments: list[SegmentIn]) -> None:
        await self.session.execute(
            delete(TranscriptSegment).where(TranscriptSegment.video_id == video_id)
        )
        ordered = sorted(segments, key=lambda s: s.start_seconds)
        self.session.add_all(
            TranscriptSegment(
                video_id=video_id,
                position=i,
                start_seconds=s.start_seconds,
                end_seconds=s.end_seconds,
                text=s.text,
            )
            for i, s in enumerate(ordered)
        )
        await self.session.flush()

    async def get_transcript(self, video_id: UUID) -> list[TranscriptSegment]:
        query = (
            select(TranscriptSegment)
            .where(TranscriptSegment.video_id == video_id)
            .order_by(TranscriptSegment.position)
        )
        return list((await self.session.scalars(query)).all())

    async def has_transcript(self, video_id: UUID) -> bool:
        query = select(TranscriptSegment.video_id).where(TranscriptSegment.video_id == video_id)
        return (await self.session.scalar(query.limit(1))) is not None


class SkillVideosRepo:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def choose(self, skill_id: UUID, video_id: UUID, chosen_by: str) -> None:
        values = {"skill_id": skill_id, "video_id": video_id, "chosen_by": chosen_by}
        statement = (
            insert(SkillVideo)
            .values(**values)
            .on_conflict_do_update(index_elements=["skill_id"], set_=values)
        )
        await self.session.execute(statement)

    async def choose_if_absent(self, skill_id: UUID, video_id: UUID, chosen_by: str) -> None:
        """Never replaces an existing choice, so an AI default cannot beat the student's pick."""
        statement = (
            insert(SkillVideo)
            .values(skill_id=skill_id, video_id=video_id, chosen_by=chosen_by)
            .on_conflict_do_nothing(index_elements=["skill_id"])
        )
        await self.session.execute(statement)

    async def get(self, skill_id: UUID) -> SkillVideo | None:
        # populate_existing: a choice written by upsert must not be hidden by a stale copy
        return await self.session.get(SkillVideo, skill_id, populate_existing=True)
