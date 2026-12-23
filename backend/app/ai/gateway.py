import logging
import math
import re
from collections.abc import Awaitable, Callable
from functools import lru_cache

import litellm
from litellm import Router
from litellm.types.router import RouterRateLimitError
from pydantic import BaseModel, ValidationError

from app.ai.budget import AiBudget
from app.ai.cache import AICache, build_cache_key
from app.config import Settings, get_settings
from app.db import DbSession
from app.request_id import current_request_id

logger = logging.getLogger(__name__)

Completion = Callable[[list[dict]], Awaitable[str]]

DEFAULT_RETRY_AFTER_SECONDS = 30
# Settings field that holds the API key for each LiteLLM provider prefix.
PROVIDER_KEYS = {
    "gemini": "gemini_api_key",
    "groq": "groq_api_key",
    "openrouter": "openrouter_api_key",
}
UNAVAILABLE_ERRORS = (
    litellm.RateLimitError,
    litellm.ServiceUnavailableError,
    litellm.APIConnectionError,
    litellm.Timeout,
    litellm.InternalServerError,
    litellm.AuthenticationError,
    litellm.NotFoundError,  # wrong model name in AI_MODELS
    litellm.BadRequestError,  # a provider removed the model, or the prompt is too long
    litellm.PermissionDeniedError,
    RouterRateLimitError,  # every deployment is cooling down
)


class AIUnavailableError(Exception):
    """All providers failed or are rate-limited."""

    def __init__(self, retry_after_seconds: int = DEFAULT_RETRY_AFTER_SECONDS) -> None:
        super().__init__(f"AI unavailable, retry after {retry_after_seconds}s")
        self.retry_after_seconds = retry_after_seconds


class AIInvalidOutputError(Exception):
    """The model output failed validation twice."""


def _describe(error: ValidationError) -> str:
    """Short error text without the input, which is model output and may repeat user data."""
    problems = error.errors(include_input=False, include_url=False, include_context=False)
    text = "; ".join(f"{'.'.join(map(str, p['loc'])) or 'output'}: {p['msg']}" for p in problems)
    return text[:1000]


def _strip_code_fence(text: str) -> str:
    match = re.fullmatch(r"```(?:json)?\s*(.*?)\s*```", text.strip(), re.DOTALL | re.IGNORECASE)
    return match.group(1) if match else text


def _unescape(text: str) -> str:
    """Prompts send <, > and & as entities, models copy them back and the screen shows them as
    they are. Only these three: html.unescape would also rewrite "&region" in a URL.
    shortcut: a lesson about HTML entities loses them; decode per field if such a course comes."""
    return text.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")


def _clean(output: str) -> str:
    return _unescape(_strip_code_fence(output))


class AIGateway:
    def __init__(
        self, completion: Completion, cache: AICache, budget: AiBudget | None = None
    ) -> None:
        self.completion = completion
        self.cache = cache
        self.budget = budget

    async def _complete(self, task: str, messages: list[dict]) -> str:
        """One real provider call, counted against the budget."""
        if self.budget:
            await self.budget.check(self.cache.session, task)
        output = await self.completion(messages)
        if self.budget:
            try:
                await self.budget.record(task)
            except Exception:  # losing the count is better than losing an answer already paid for
                logger.warning("could not record an AI call request_id=%s", current_request_id())
        return output

    async def generate[T: BaseModel](
        self,
        *,
        task: str,
        prompt_version: str,
        messages: list[dict],
        response_model: type[T],
        cache_parts: dict,
        cache: bool = True,
    ) -> T:
        # The cache is read first, so a cached answer is served even when providers are down.
        key = build_cache_key(task, prompt_version, cache_parts)
        cached = await self.cache.get(key) if cache else None
        if cached is not None:
            try:
                return response_model.model_validate_json(cached)
            except ValidationError:
                pass  # entry written for an older schema; generate again

        output = await self._complete(task, messages)
        try:
            result = response_model.model_validate_json(_clean(output))
        except ValidationError as error:
            # One retry: show the model its own answer and the validation error.
            retry = [
                *messages,
                {"role": "assistant", "content": output},
                {
                    "role": "user",
                    "content": f"Your answer was invalid: {_describe(error)}\n"
                    "Reply again with only the corrected JSON.",
                },
            ]
            output = await self._complete(task, retry)
            try:
                result = response_model.model_validate_json(_clean(output))
            except ValidationError as second_error:
                raise AIInvalidOutputError(_describe(second_error)) from None

        if cache:  # cache=False keeps what a student wrote out of the shared cache
            await self.cache.set(key, task, prompt_version, result.model_dump_json())
        return result


def _retry_after_seconds(error: Exception) -> int:
    if isinstance(error, RouterRateLimitError):
        return max(1, math.ceil(error.cooldown_time))
    headers = {str(k).lower(): v for k, v in (getattr(error, "headers", None) or {}).items()}
    try:
        return max(1, int(headers.get("retry-after", DEFAULT_RETRY_AFTER_SECONDS)))
    except (TypeError, ValueError):
        return DEFAULT_RETRY_AFTER_SECONDS


def litellm_completion(router: Router, model: str) -> Completion:
    """Wrap the router: provider outages become AIUnavailableError, other errors are bugs."""

    async def completion(messages: list[dict]) -> str:
        try:
            response = await router.acompletion(model=model, messages=messages)
        except UNAVAILABLE_ERRORS as error:
            # Log only the error class: provider messages can contain URLs with API keys,
            # so the original error is not chained either.
            # A 400 is usually our own bug (prompt too long, bad parameter): make it easy to find.
            level = logging.ERROR if isinstance(error, litellm.BadRequestError) else logging.WARNING
            logger.log(
                level,
                "AI provider unavailable: %s request_id=%s",
                type(error).__name__,
                current_request_id(),
            )
            raise AIUnavailableError(_retry_after_seconds(error)) from None
        return response.choices[0].message.content or ""

    return completion


def ai_is_configured(settings: Settings) -> bool:
    """True when build_router would succeed: every model has a known provider and at least one
    has its API key. It says "configured", not "healthy": a wrong key or a rate limit still shows
    up only when a call is made."""
    prefixes = [model.split("/")[0] for model in settings.ai_models]
    if any(prefix not in PROVIDER_KEYS for prefix in prefixes):
        return False
    return any(getattr(settings, PROVIDER_KEYS[prefix]) for prefix in prefixes)


def build_router(settings: Settings) -> tuple[Router, str]:
    """One deployment per configured model; each falls back to the models after it."""
    deployments = []
    for model in settings.ai_models:
        provider = model.split("/")[0]
        if provider not in PROVIDER_KEYS:
            raise RuntimeError(f"AI_MODELS has an unknown provider prefix: {model!r}")
        key = getattr(settings, PROVIDER_KEYS[provider])
        if key:  # no key for this provider: skip the model
            name = f"model-{len(deployments)}"
            deployments.append(
                {"model_name": name, "litellm_params": {"model": model, "api_key": key}}
            )
    if not deployments:
        raise RuntimeError("No AI model is usable: set AI_MODELS and the matching API keys")

    names = [d["model_name"] for d in deployments]
    fallbacks = [{name: names[i + 1 :]} for i, name in enumerate(names[:-1])]
    router = Router(
        model_list=deployments,
        fallbacks=fallbacks,
        num_retries=0,  # no retry on the same model; the fallback chain does the retrying
        allowed_fails=2,
        cooldown_time=60,
        timeout=10,  # a slow model delays a request by at most this long before the next one
    )
    return router, names[0]


@lru_cache
def _shared_router() -> tuple[Router, str]:
    # One router for the whole process, so its provider cooldowns are remembered.
    return build_router(get_settings())


async def _configured_completion(messages: list[dict]) -> str:
    # The router is built on the first real model call, not per request, so endpoints that
    # need no model (validation errors, cached answers) work even when AI is not configured.
    try:
        router, first_model = _shared_router()
    except RuntimeError as error:
        logger.error("AI is not configured: %s", error)
        raise AIUnavailableError() from None
    return await litellm_completion(router, first_model)(messages)


def task_caps(per_task: int, hourly: int) -> dict[str, int]:
    """Hourly cap for each task a visitor can start. New goals, skills and free-text answers miss
    the cache, so one task alone must not spend the shared hour. The tutor gets double room.
    shortcut: a script that uses several tasks can still spend the shared cap; sessions are free."""
    caps = dict.fromkeys(
        (
            "roadmap",
            "video_rank",
            "quiz",
            "cards",
            "homework",
            "homework_review",
            "explain",
            "placement",
            "level_test",
        ),
        per_task,
    )
    caps["tutor"] = per_task * 2
    return {task: min(cap, hourly) for task, cap in caps.items()}  # never above the shared cap


def get_gateway(db: DbSession) -> AIGateway:
    settings = get_settings()
    # Without AI there is no provider call to count: only the cache is served.
    budget = None
    if ai_is_configured(settings):
        budget = AiBudget(
            settings.ai_hourly_budget,
            settings.ai_daily_budget,
            task_caps(settings.ai_task_hourly_budget, settings.ai_hourly_budget),
        )
    return AIGateway(_configured_completion, AICache(db), budget)
