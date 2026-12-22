import pytest
from pydantic import BaseModel
from sqlalchemy import text

from app import db
from app.ai.budget import AiBudget
from app.ai.cache import AICache
from app.ai.gateway import AIGateway, AIUnavailableError, get_gateway
from app.config import get_settings


class Out(BaseModel):
    answer: str


class Counting:
    def __init__(self, *replies: str):
        self.replies = list(replies)
        self.calls = 0

    async def __call__(self, messages):
        self.calls += 1
        return self.replies.pop(0)


@pytest.fixture(autouse=True)
async def clean_calls(engine, monkeypatch):
    """The budget uses its own transactions on the shared engine, so tests clean up themselves."""
    monkeypatch.setattr(db, "get_engine", lambda: engine)
    yield
    async with engine.begin() as connection:
        await connection.execute(text("delete from ai_calls"))


async def ask(gateway, key: str, task: str = "demo"):
    return await gateway.generate(
        task=task,
        prompt_version="v1",
        messages=[{"role": "user", "content": key}],
        response_model=Out,
        cache_parts={"key": key},
    )


def gateway(session, completion, limit: int, daily: int = 1000) -> AIGateway:
    return AIGateway(completion, AICache(session), AiBudget(limit, daily))


async def test_live_calls_stop_when_the_hourly_budget_is_spent(session):
    completion = Counting('{"answer": "1"}', '{"answer": "2"}', '{"answer": "3"}')
    gw = gateway(session, completion, limit=2)

    await ask(gw, "a")
    await ask(gw, "b")
    with pytest.raises(AIUnavailableError) as error:
        await ask(gw, "c")

    assert completion.calls == 2  # the third never reached a provider
    assert 1 <= error.value.retry_after_seconds <= 3600


async def test_answers_already_in_the_cache_are_served_after_the_budget_is_spent(session):
    completion = Counting('{"answer": "1"}')
    gw = gateway(session, completion, limit=1)
    await ask(gw, "a")

    assert (await ask(gw, "a")).answer == "1"  # from the cache, no provider call needed
    with pytest.raises(AIUnavailableError):
        await ask(gw, "other question")


async def test_a_retry_after_invalid_output_counts_as_a_call_too(session):
    completion = Counting("not json", '{"answer": "ok"}')
    gw = gateway(session, completion, limit=2)

    await ask(gw, "a")  # two provider calls: the answer was invalid once

    with pytest.raises(AIUnavailableError):
        await ask(gw, "b")


async def test_calls_older_than_an_hour_do_not_count(session, engine):
    async with engine.begin() as connection:
        await connection.execute(
            text(
                "insert into ai_calls (id, task, created_at) "
                "values (gen_random_uuid(), 'old', now() - interval '2 hours')"
            )
        )
    completion = Counting('{"answer": "1"}')

    assert (await ask(gateway(session, completion, limit=1), "a")).answer == "1"


async def test_a_provider_failure_is_not_counted_as_a_call(session):
    class Down:
        async def __call__(self, messages):
            raise AIUnavailableError(retry_after_seconds=5)

    gw = gateway(session, Down(), limit=1)
    with pytest.raises(AIUnavailableError):
        await ask(gw, "a")

    completion = Counting('{"answer": "1"}')
    assert (await ask(gateway(session, completion, limit=1), "b")).answer == "1"


async def test_the_server_gateway_uses_the_budget_from_the_settings_when_ai_is_configured(
    session, monkeypatch
):
    assert get_gateway(session).budget is None  # AI is off in tests: only the cache is served

    monkeypatch.setattr("app.ai.gateway.ai_is_configured", lambda settings: True)
    gw = get_gateway(session)

    assert isinstance(gw.budget, AiBudget)
    assert gw.budget.limit == get_settings().ai_hourly_budget


async def test_a_daily_cap_applies_even_when_the_hourly_one_has_room(session, engine):
    async with engine.begin() as connection:
        await connection.execute(
            text(
                "insert into ai_calls (id, task, created_at) "
                "select gen_random_uuid(), 'earlier', now() - interval '5 hours' "
                "from generate_series(1, 3)"
            )
        )
    completion = Counting('{"answer": "1"}')

    with pytest.raises(AIUnavailableError):
        await ask(gateway(session, completion, limit=100, daily=3), "a")
    assert completion.calls == 0


async def test_retry_after_is_when_the_budget_has_room_again_not_when_the_oldest_call_leaves(
    session, engine
):
    async with engine.begin() as connection:  # 3 calls at 50, 40 and 30 minutes ago; the cap is 2
        for minutes in (50, 40, 30):
            await connection.execute(
                text(
                    "insert into ai_calls (id, task, created_at) values "
                    "(gen_random_uuid(), 'x', now() - make_interval(mins => :m))"
                ),
                {"m": minutes},
            )

    with pytest.raises(AIUnavailableError) as error:
        await ask(gateway(session, Counting(), limit=2), "a")

    # two calls must leave the window before there is room: the 2nd oldest leaves in 20 minutes
    assert 1150 <= error.value.retry_after_seconds <= 1250


async def test_a_failure_to_record_a_call_does_not_lose_the_answer(session, monkeypatch):
    gw = gateway(session, Counting('{"answer": "ok"}'), limit=5)

    async def broken_record(task):
        raise RuntimeError("database hiccup")

    monkeypatch.setattr(gw.budget, "record", broken_record)

    assert (await ask(gw, "a")).answer == "ok"


async def test_a_failure_to_check_the_budget_is_a_clean_ai_unavailable_not_a_500(
    session, monkeypatch
):
    gw = gateway(session, Counting('{"answer": "ok"}'), limit=5)

    async def broken_check(session):
        raise RuntimeError("database hiccup")

    monkeypatch.setattr(gw.budget, "_count", broken_check)

    with pytest.raises(AIUnavailableError):
        await ask(gw, "a")


def test_the_connection_pool_leaves_room_for_requests_that_wait_for_an_ai_call():
    pool = db.make_engine("postgresql+asyncpg://nobody:nothing@127.0.0.1:1/none").pool
    assert pool.size() + pool._max_overflow >= 30


async def test_an_answer_with_cache_off_is_neither_read_nor_stored(session):
    completion = Counting('{"answer": "1"}', '{"answer": "2"}')
    gw = gateway(session, completion, limit=100)

    first = await gw.generate(
        task="demo",
        prompt_version="v1",
        messages=[{"role": "user", "content": "x"}],
        response_model=Out,
        cache_parts={"key": "x"},
        cache=False,
    )
    second = await gw.generate(
        task="demo",
        prompt_version="v1",
        messages=[{"role": "user", "content": "x"}],
        response_model=Out,
        cache_parts={"key": "x"},
        cache=False,
    )

    assert (first.answer, second.answer) == ("1", "2")  # asked twice: nothing was cached
    assert (await session.execute(text("select count(*) from ai_cache"))).scalar_one() == 0


async def test_one_task_can_have_its_own_hourly_cap_that_leaves_room_for_the_others(session):
    completion = Counting(*[f'{{"answer": "{i}"}}' for i in range(5)])
    gw = AIGateway(completion, AICache(session), AiBudget(100, 1000, {"roadmap": 2}))

    await ask(gw, "a", task="roadmap")
    await ask(gw, "b", task="roadmap")
    with pytest.raises(AIUnavailableError) as error:
        await ask(gw, "c", task="roadmap")
    assert (await ask(gw, "d", task="tutor")).answer == "2"  # other tasks still have room

    assert completion.calls == 3
    assert 3000 < error.value.retry_after_seconds <= 3600  # the first call leaves in about an hour


async def test_a_cached_answer_of_a_capped_task_is_still_served(session):
    completion = Counting('{"answer": "1"}')
    gw = AIGateway(completion, AICache(session), AiBudget(100, 1000, {"roadmap": 1}))
    await ask(gw, "a", task="roadmap")

    assert (await ask(gw, "a", task="roadmap")).answer == "1"
