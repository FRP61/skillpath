"""Load the seed, refresh videos from the YouTube playlists of the sources, attach subtitles.

Run from backend/: uv run python -m app.seed
Needs DATABASE_URL. With YOUTUBE_API_KEY it also syncs the playlists (a source is checked again
only when its data is older than 24 hours).
"""

import asyncio
from pathlib import Path

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_engine
from app.repositories.sources import SourcesRepo
from app.seed import load_seed, load_transcripts
from app.services.sync import sync_source
from app.sources.youtube import YouTubeClient

SEED_DIR = Path(__file__).resolve().parents[3] / "seed"


async def main() -> None:
    api_key = get_settings().youtube_api_key
    try:
        async with get_engine().begin() as connection:
            async with AsyncSession(bind=connection) as session:
                report = await load_seed(session, SEED_DIR)
                synced = 0
                if api_key:
                    async with httpx.AsyncClient(timeout=30) as http:
                        youtube = YouTubeClient(api_key, http)
                        for source in await SourcesRepo(session).list_all():
                            synced += (await sync_source(session, youtube, source)).videos
                transcripts = await load_transcripts(session, SEED_DIR)  # after the sync
    finally:
        await get_engine().dispose()
    print(
        f"seed loaded: {report.sources} sources, {report.videos} listed videos, "
        f"{synced} videos synced from playlists, {transcripts} transcripts"
        + ("" if api_key else " (YOUTUBE_API_KEY is not set: playlists were not synced)")
    )


asyncio.run(main())
