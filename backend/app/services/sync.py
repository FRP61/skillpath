from dataclasses import dataclass
from datetime import timedelta
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.video import Source
from app.repositories.sources import VideosRepo
from app.sources.youtube import VideoInfo

# A source is checked again only when one of its videos was last checked longer ago than this.
MAX_AGE = timedelta(hours=24)


class PlaylistReader(Protocol):
    async def playlist_videos(self, playlist_id: str) -> list[VideoInfo]: ...


@dataclass
class SyncReport:
    synced: bool
    videos: int


async def sync_source(session: AsyncSession, youtube: PlaylistReader, source: Source) -> SyncReport:
    """Refresh a source's videos from YouTube, spending quota only when the data is stale.

    Does not commit. If it raises, the caller must roll back: a half-written sync is not valid.
    """
    videos = VideosRepo(session)
    if not source.youtube_playlist_id or not await videos.needs_check(source.id, MAX_AGE):
        return SyncReport(False, 0)

    found = await youtube.playlist_videos(source.youtube_playlist_id)
    for info in found:
        await videos.upsert(
            source_id=source.id,
            youtube_id=info.youtube_id,
            title=info.title,
            duration_seconds=info.duration_seconds,
            embeddable=info.embeddable,
            checked=True,
        )
    await videos.mark_missing_unavailable(source.id, {v.youtube_id for v in found})
    return SyncReport(True, len(found))
