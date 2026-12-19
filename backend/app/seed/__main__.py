import asyncio
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_engine
from app.seed import load_seed

SEED_DIR = Path(__file__).resolve().parents[3] / "seed"


async def main() -> None:
    try:
        async with get_engine().begin() as connection:
            async with AsyncSession(bind=connection) as session:
                report = await load_seed(session, SEED_DIR)
    finally:
        await get_engine().dispose()
    print(
        f"seed loaded: {report.sources} sources, {report.videos} videos, "
        f"{report.transcripts} transcripts"
    )


asyncio.run(main())
