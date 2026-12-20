"""Fill the AI cache with the demo path, or check that the path works without AI.

Run from backend/: uv run python -m app.warm
- With AI configured (keys and AI_MODELS) it walks seed/demo.json and the answers land in the cache.
- With AI switched off (AI_MODELS empty) it walks the same path and proves the demo needs no AI.
Needs DATABASE_URL, CORS_ORIGINS and SESSION_SECRET, as the server does. The students made for
the walk are removed afterwards; the cache stays.
"""

import asyncio
from pathlib import Path

from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app import db
from app.ai.gateway import ai_is_configured
from app.config import get_settings
from app.demo import DemoFile, WarmError, WarmReport, run_demo_path
from app.main import create_app

DEMO_FILE = Path(__file__).resolve().parents[2] / "seed" / "demo.json"


async def main() -> None:
    live = ai_is_configured(get_settings())
    config = DemoFile.model_validate_json(DEMO_FILE.read_text("utf-8"))
    report = WarmReport()
    transport = ASGITransport(app=create_app())
    try:
        async with AsyncClient(transport=transport, base_url="http://warm", timeout=180) as client:
            await run_demo_path(client, config, report)
    except WarmError as error:
        print(f"FAILED: {error}")
        raise SystemExit(1) from None
    finally:
        if report.user_ids:  # the students are temporary; their cached answers are not
            async with db.get_engine().begin() as connection:
                await connection.execute(
                    text("delete from users where id::text = any(:ids)"), {"ids": report.user_ids}
                )
        await db.get_engine().dispose()
    print(
        ("AI live: cache filled" if live else "AI off: the whole path was served from the cache")
        + f" | goals {report.goals}, skills {report.skills}, tutor answers {report.tutor_answers}, "
        f"quizzes {report.quizzes}"
    )


if __name__ == "__main__":
    asyncio.run(main())
