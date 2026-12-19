from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.skill import SkillVideo
from app.models.video import Source, TranscriptSegment, Video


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
    ) -> Video:
        values = {
            "source_id": source_id,
            "youtube_id": youtube_id,
            "title": title,
            "duration_seconds": duration_seconds,
            "embeddable": embeddable,
        }
        updates = {k: v for k, v in values.items() if not (keep_embeddable and k == "embeddable")}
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

    async def get(self, skill_id: UUID) -> SkillVideo | None:
        return await self.session.get(SkillVideo, skill_id)
