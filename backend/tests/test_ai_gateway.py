import httpx
import litellm
import pytest
from litellm.types.router import RouterRateLimitError
from pydantic import BaseModel

from app.ai.cache import AICache, build_cache_key
from app.ai.gateway import (
    AIGateway,
    AIInvalidOutputError,
    AIUnavailableError,
    build_router,
    litellm_completion,
)
from app.config import Settings, get_settings


class Out(BaseModel):
    answer: str


MESSAGES = [{"role": "user", "content": "hi"}]


class FakeCompletion:
    """Returns the queued replies in order; an Exception in the queue is raised."""

    def __init__(self, *replies: str | Exception):
        self.replies = list(replies)
        self.calls: list[list[dict]] = []

    async def __call__(self, messages: list[dict]) -> str:
        self.calls.append(messages)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


def gateway(session, completion) -> AIGateway:
    return AIGateway(completion, AICache(session))


async def generate(gw: AIGateway, *, prompt_version="v1", cache_parts=None) -> Out:
    return await gw.generate(
        task="demo",
        prompt_version=prompt_version,
        messages=MESSAGES,
        response_model=Out,
        cache_parts=cache_parts or {"goal": "cv"},
    )


async def test_valid_json_is_parsed_into_response_model(session):
    fake = FakeCompletion('{"answer": "ok"}')
    assert await generate(gateway(session, fake)) == Out(answer="ok")


async def test_json_wrapped_in_a_code_fence_is_accepted(session):
    fake = FakeCompletion('```json\n{"answer": "ok"}\n```')
    assert await generate(gateway(session, fake)) == Out(answer="ok")


async def test_entities_copied_from_the_escaped_prompt_are_turned_back(session):
    # prompts send <, > and & escaped; the screen would show the entities as they are
    fake = FakeCompletion('{"answer": "List&lt;T&gt; &amp;&amp; &amp;lt; R&region=1"}')
    out = await generate(gateway(session, fake))
    assert out == Out(answer="List<T> && &lt; R&region=1")


async def test_a_cached_answer_is_not_decoded_twice(session):
    fake = FakeCompletion('{"answer": "write &amp;lt; for <"}')
    gw = gateway(session, fake)
    first = await generate(gw)
    assert await generate(gw) == first == Out(answer="write &lt; for <")


async def test_second_identical_call_hits_cache_and_does_not_call_model(session):
    fake = FakeCompletion('{"answer": "ok"}')
    gw = gateway(session, fake)
    await generate(gw)
    assert await generate(gw) == Out(answer="ok")
    assert len(fake.calls) == 1


async def test_changing_prompt_version_misses_cache(session):
    fake = FakeCompletion('{"answer": "one"}', '{"answer": "two"}')
    gw = gateway(session, fake)
    await generate(gw, prompt_version="v1")
    assert await generate(gw, prompt_version="v2") == Out(answer="two")
    assert len(fake.calls) == 2


async def test_changing_cache_parts_misses_cache(session):
    fake = FakeCompletion('{"answer": "one"}', '{"answer": "two"}')
    gw = gateway(session, fake)
    await generate(gw, cache_parts={"goal": "cv"})
    assert await generate(gw, cache_parts={"goal": "nlp"}) == Out(answer="two")


def test_cache_key_ignores_dict_order_and_depends_on_task_and_version():
    base = build_cache_key("t", "v1", {"a": 1, "b": 2})
    assert base == build_cache_key("t", "v1", {"b": 2, "a": 1})
    assert base != build_cache_key("other", "v1", {"a": 1, "b": 2})
    assert base != build_cache_key("t", "v2", {"a": 1, "b": 2})


async def test_invalid_json_triggers_one_retry_then_succeeds(session):
    fake = FakeCompletion("not json", '{"answer": "ok"}')
    assert await generate(gateway(session, fake)) == Out(answer="ok")
    assert len(fake.calls) == 2
    retry_messages = fake.calls[1]
    assert retry_messages[:1] == MESSAGES
    assert retry_messages[1] == {"role": "assistant", "content": "not json"}
    assert retry_messages[2]["role"] == "user"  # carries the validation error back


async def test_invalid_twice_raises_ai_invalid_output_error_and_caches_nothing(session):
    fake = FakeCompletion("bad", '{"wrong": 1}', '{"answer": "ok"}')
    gw = gateway(session, fake)
    with pytest.raises(AIInvalidOutputError):
        await generate(gw)
    assert len(fake.calls) == 2

    assert await generate(gw) == Out(answer="ok")  # the failure was not cached
    assert len(fake.calls) == 3


async def test_all_providers_failing_raises_ai_unavailable_with_retry_after(session):
    fake = FakeCompletion(AIUnavailableError(retry_after_seconds=42))
    with pytest.raises(AIUnavailableError) as error:
        await generate(gateway(session, fake))
    assert error.value.retry_after_seconds == 42


async def test_cache_is_served_when_providers_are_down(session):
    fake = FakeCompletion('{"answer": "ok"}', AIUnavailableError(retry_after_seconds=30))
    gw = gateway(session, fake)
    await generate(gw)
    assert await generate(gw) == Out(answer="ok")  # no second call, so no error


async def test_litellm_errors_become_ai_unavailable_with_retry_after():
    class Router:
        def __init__(self, error: Exception):
            self.error = error

        async def acompletion(self, **kwargs):
            raise self.error

    limited = litellm.RateLimitError("limit", "gemini", "m", headers={"retry-after": "17"})
    with pytest.raises(AIUnavailableError) as error:
        await litellm_completion(Router(limited), "m0")(MESSAGES)
    assert error.value.retry_after_seconds == 17

    timeout = litellm.Timeout("slow", "m", "gemini")
    with pytest.raises(AIUnavailableError) as error:
        await litellm_completion(Router(timeout), "m0")(MESSAGES)
    assert error.value.retry_after_seconds == 30  # default when the provider gives no hint

    with pytest.raises(ValueError):  # a bug in our code must not look like "providers down"
        await litellm_completion(Router(ValueError("bug")), "m0")(MESSAGES)


class StubRouter:
    """Stands in for litellm.Router: returns a reply or raises the queued error."""

    def __init__(self, reply: str | None = None, error: Exception | None = None):
        self.reply, self.error = reply, error

    async def acompletion(self, **kwargs):
        if self.error:
            raise self.error
        message = type("Message", (), {"content": self.reply})
        return type("Response", (), {"choices": [type("Choice", (), {"message": message})]})


async def test_litellm_completion_returns_the_text_of_the_first_choice():
    assert await litellm_completion(StubRouter("hello"), "m0")(MESSAGES) == "hello"
    assert await litellm_completion(StubRouter(None), "m0")(MESSAGES) == ""


async def test_every_provider_in_cooldown_is_unavailable_not_a_server_error():
    cooldown = RouterRateLimitError("m0", 45.0, False, [])
    with pytest.raises(AIUnavailableError) as error:
        await litellm_completion(StubRouter(error=cooldown), "m0")(MESSAGES)
    assert error.value.retry_after_seconds == 45


@pytest.mark.parametrize(
    "error",
    [
        litellm.AuthenticationError("bad key", "gemini", "m"),
        litellm.NotFoundError("no such model", "gemini", "m"),
        litellm.BadRequestError("model removed", "groq", "m"),
        litellm.PermissionDeniedError(
            "blocked",
            "gemini",
            "m",
            response=httpx.Response(403, request=httpx.Request("POST", "https://example.org")),
        ),
    ],
)
async def test_provider_configuration_errors_are_unavailable_and_hide_the_message(error, caplog):
    with pytest.raises(AIUnavailableError) as raised:
        await litellm_completion(StubRouter(error=error), "m0")(MESSAGES)
    assert raised.value.__cause__ is None  # the original message may contain an API key
    for secret in ("bad key", "no such model", "model removed", "blocked"):
        assert secret not in caplog.text


async def test_unavailable_on_the_retry_after_invalid_output_propagates(session):
    fake = FakeCompletion("not json", AIUnavailableError(retry_after_seconds=9))
    with pytest.raises(AIUnavailableError):
        await generate(gateway(session, fake))


async def test_stale_cache_entry_is_replaced_after_regeneration(session):
    key = build_cache_key("demo", "v1", {"goal": "cv"})
    await AICache(session).set(key, "demo", "v1", '{"old_schema": true}')
    fake = FakeCompletion('{"answer": "fresh"}')
    gw = gateway(session, fake)

    assert await generate(gw) == Out(answer="fresh")
    assert await generate(gw) == Out(answer="fresh")  # now served from the cache
    assert len(fake.calls) == 1


async def test_retry_message_does_not_echo_the_model_output(session):
    fake = FakeCompletion("SECRET-GOAL-TEXT not json", '{"answer": "ok"}')
    await generate(gateway(session, fake))
    assert "SECRET-GOAL-TEXT" not in fake.calls[1][2]["content"]


async def test_invalid_output_error_message_does_not_echo_the_model_output(session):
    fake = FakeCompletion('{"wrong": "SECRET-GOAL-TEXT"}', '{"wrong": "SECRET-GOAL-TEXT"}')
    with pytest.raises(AIInvalidOutputError) as error:
        await generate(gateway(session, fake))
    assert "SECRET-GOAL-TEXT" not in str(error.value)


async def test_code_fence_and_retry_after_header_are_case_insensitive(session):
    fake = FakeCompletion('```JSON\n{"answer": "ok"}\n```')
    assert await generate(gateway(session, fake)) == Out(answer="ok")

    limited = litellm.RateLimitError("limit", "gemini", "m", headers={"Retry-After": "12"})
    with pytest.raises(AIUnavailableError) as error:
        await litellm_completion(StubRouter(error=limited), "m0")(MESSAGES)
    assert error.value.retry_after_seconds == 12


def settings(**overrides) -> Settings:
    values = {
        "database_url": "postgresql+asyncpg://u:p@h/db",
        "cors_origins": "http://a.test",
        "session_secret": "a" * 32,
        **overrides,
    }
    return Settings(_env_file=None, **values)


def test_router_has_one_deployment_per_configured_model_with_fallback_chain():
    router, first = build_router(
        settings(ai_models="gemini/model-a,groq/model-b", gemini_api_key="k1", groq_api_key="k2")
    )
    names = [deployment["model_name"] for deployment in router.registry().all()]
    assert len(names) == 2
    assert first == names[0]
    assert router.settings().fallbacks == [{names[0]: [names[1]]}]


def test_router_skips_models_without_a_key_and_fails_when_none_is_left():
    router, _ = build_router(settings(ai_models="gemini/a,groq/b", groq_api_key="k"))
    assert len(router.registry().all()) == 1
    with pytest.raises(RuntimeError):
        build_router(settings(ai_models="gemini/a"))
    with pytest.raises(RuntimeError):
        build_router(settings())


def test_unknown_provider_prefix_fails_loudly():
    with pytest.raises(RuntimeError, match="unknown"):
        build_router(settings(ai_models="gemini-2.0-flash", gemini_api_key="k"))


async def test_gateway_without_ai_configuration_is_unavailable_but_still_serves_the_cache(session):
    from app.ai.gateway import get_gateway

    gw = get_gateway(session)  # the test environment has no AI_MODELS
    with pytest.raises(AIUnavailableError):
        await generate(gw)

    await AICache(session).set(
        build_cache_key("demo", "v1", {"goal": "cv"}), "demo", "v1", '{"answer": "cached"}'
    )
    assert await generate(gw) == Out(answer="cached")


def test_ai_is_configured_only_with_a_known_provider_and_its_key():
    from app.ai.gateway import ai_is_configured

    assert ai_is_configured(settings(ai_models="gemini/a", gemini_api_key="k"))
    assert ai_is_configured(settings(ai_models="groq/b,gemini/a", groq_api_key="k"))
    assert not ai_is_configured(settings(ai_models="gemini/a"))  # no key
    assert not ai_is_configured(settings())  # no models
    assert not ai_is_configured(settings(ai_models="unknown/x", gemini_api_key="k"))


def test_one_slow_model_cannot_hold_a_request_for_long():
    from app.ai.gateway import build_router
    from app.config import Settings

    router, _ = build_router(
        Settings(
            database_url="postgresql+asyncpg://u:p@h/d",
            cors_origins="http://x.test",
            session_secret="x" * 20,
            ai_models="gemini/a,groq/b",
            gemini_api_key="k",
            groq_api_key="k",
        )
    )
    assert router.timeout <= 10


def test_every_task_that_a_visitor_can_start_has_its_own_hourly_cap():
    from app.ai.gateway import task_caps

    assert task_caps(40, 150) == {
        "roadmap": 40,
        "video_rank": 40,
        "quiz": 40,
        "cards": 40,
        "homework": 40,
        "homework_review": 40,
        "explain": 40,
        "placement": 40,
        "level_test": 40,
        "tutor": 80,  # the tutor is the main use, so it gets double
    }


def test_a_task_cap_never_exceeds_the_shared_hourly_cap():
    from app.ai.gateway import task_caps

    assert max(task_caps(100, 60).values()) == 60


def test_the_gateway_hands_the_task_caps_to_the_budget(monkeypatch):
    import app.ai.gateway as gateway_module
    from app.ai.gateway import get_gateway, task_caps

    settings = get_settings()
    monkeypatch.setattr(gateway_module, "ai_is_configured", lambda _: True)

    gateway = get_gateway(None)

    assert gateway.budget.task_limits == task_caps(
        settings.ai_task_hourly_budget, settings.ai_hourly_budget
    )
