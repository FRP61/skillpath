import json
import re
from dataclasses import dataclass
from pathlib import Path

from pydantic import BaseModel, Field, model_validator
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.sources import SourcesRepo, VideosRepo
from app.sources.vtt import chunk_segments, parse_vtt

MAX_TRANSCRIPT_BYTES = 5_000_000
TRANSCRIPT_CHUNK_SECONDS = 25
YOUTUBE_ID = re.compile(r"[A-Za-z0-9_-]{11}")
SUBTITLE_SUFFIXES = {".vtt", ".srt"}


class SeedSource(BaseModel):
    key: str = Field(min_length=1)
    name: str = Field(min_length=1)
    licence: str = Field(min_length=1)  # shown in the app, so never empty
    url: str = Field(min_length=1)
    youtube_playlist_id: str | None = None


class SeedVideo(BaseModel):
    source: str  # key of a source
    # A real YouTube id. The strict pattern also keeps it safe to use in a file name.
    youtube_id: str = Field(pattern=r"^[A-Za-z0-9_-]{11}$")
    title: str = Field(min_length=1)
    duration_seconds: int = Field(gt=0)
    embeddable: bool = True


class SeedFile(BaseModel):
    sources: list[SeedSource]
    videos: list[SeedVideo]

    @model_validator(mode="after")
    def check_references(self) -> "SeedFile":
        keys = [s.key for s in self.sources]
        ids = [v.youtube_id for v in self.videos]
        if len(set(keys)) != len(keys) or len(set(ids)) != len(ids):
            raise ValueError("duplicate source key or youtube_id in the seed")
        for video in self.videos:
            if video.source not in keys:
                raise ValueError(f"video {video.youtube_id} has an unknown source {video.source!r}")
        return self


@dataclass
class SeedReport:
    sources: int
    videos: int
    transcripts: int


async def load_seed(session: AsyncSession, seed_dir: Path) -> SeedReport:
    """Load sources, videos and transcripts from seed_dir. Safe to run again."""
    seed = SeedFile.model_validate(json.loads((seed_dir / "sources.json").read_text("utf-8")))
    source_ids = {}
    for source in seed.sources:
        row = await SourcesRepo(session).upsert(**source.model_dump())
        source_ids[source.key] = row.id

    videos = VideosRepo(session)
    for video in seed.videos:
        await videos.upsert(
            source_id=source_ids[video.source],
            youtube_id=video.youtube_id,
            title=video.title,
            duration_seconds=video.duration_seconds,
            embeddable=video.embeddable,
            keep_embeddable=True,  # a later YouTube check owns this value
        )
    transcripts = await load_transcripts(session, seed_dir)
    return SeedReport(len(seed.sources), len(seed.videos), transcripts)


async def load_transcripts(session: AsyncSession, seed_dir: Path) -> int:
    """Attach every subtitle file in seed/transcripts to its video, if the video is in the database.

    A file is named <youtube_id>.vtt or <youtube_id>.srt. Videos may come from sources.json or from
    a playlist sync. Files with other names, and files of unknown videos, are ignored.
    """
    folder = seed_dir / "transcripts"
    if not folder.is_dir():
        return 0
    videos = VideosRepo(session)
    loaded = 0
    for path in sorted(folder.iterdir()):
        if path.suffix not in SUBTITLE_SUFFIXES or not YOUTUBE_ID.fullmatch(path.stem):
            continue
        video = await videos.get_by_youtube_id(path.stem)
        if video is None:
            continue
        raw = path.read_bytes()
        if len(raw) > MAX_TRANSCRIPT_BYTES:
            raise ValueError(f"transcript too large: {path.name}")
        segments = chunk_segments(
            parse_vtt(raw.decode("utf-8", errors="replace")), TRANSCRIPT_CHUNK_SECONDS
        )
        await videos.replace_transcript(video.id, segments)
        loaded += 1
    return loaded
