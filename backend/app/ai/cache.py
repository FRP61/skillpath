import hashlib
import json

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ai_cache import AICacheEntry


def build_cache_key(task: str, prompt_version: str, cache_parts: dict) -> str:
    # Canonical JSON, so the same parts give the same key whatever the dict order.
    parts = json.dumps(cache_parts, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(f"{task}\n{prompt_version}\n{parts}".encode()).hexdigest()


class AICache:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, key: str) -> str | None:
        entry = await self.session.get(AICacheEntry, key)
        return entry.response if entry else None

    async def set(self, key: str, task: str, prompt_version: str, response: str) -> None:
        # An existing entry is replaced: it may be stale (written for an older output schema).
        statement = insert(AICacheEntry).values(
            key=key, task=task, prompt_version=prompt_version, response=response
        )
        statement = statement.on_conflict_do_update(
            index_elements=["key"], set_={"response": response, "created_at": func.now()}
        )
        await self.session.execute(statement)
