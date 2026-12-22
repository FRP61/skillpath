"""A cap on AI requests in flight.

Each such request holds a database connection (and often an advisory lock) while the model
answers, so a burst of them could drain the pool and stall the whole API.
The slot is taken before the cache is read, so a cached answer counts too; a request the browser
dropped keeps its slot until the model answers.
shortcut: counted per process; the free Render plan runs one. Move to Postgres or Redis when
the API runs on several instances.
"""

from collections import Counter
from collections.abc import AsyncIterator
from uuid import UUID

from app.ai.gateway import AIUnavailableError
from app.deps import CurrentUser
from app.services.errors import RateLimitedError

MAX_PER_USER = 3  # a double click or a quickly left page is fine, a flood is not
MAX_TOTAL = 12  # leaves most of the pool (10 + 20) to requests that need no model
RETRY_AFTER_SECONDS = 5

_in_flight: Counter[UUID] = Counter()


async def ai_slot(user: CurrentUser) -> AsyncIterator[None]:
    student = user.id  # read now: the row may be expired or deleted when the request ends
    if _in_flight[student] >= MAX_PER_USER:
        raise RateLimitedError(RETRY_AFTER_SECONDS)
    if _in_flight.total() >= MAX_TOTAL:
        raise AIUnavailableError(RETRY_AFTER_SECONDS)
    _in_flight[student] += 1
    try:
        yield
    finally:
        _in_flight[student] -= 1
        if _in_flight[student] <= 0:
            del _in_flight[student]
