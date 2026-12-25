"""Live model selection with retries and a fallback model.

Each Gemini model retries transient failures (503 UNAVAILABLE, 429, timeouts,
connection errors) with short exponential backoff and jitter. If the primary
model still fails, Pydantic AI's FallbackModel moves the request to a second
Gemini model on the same key.
"""

import asyncio
import random
from dataclasses import dataclass, field

from pydantic_ai.exceptions import (
    FallbackExceptionGroup,
    ModelAPIError,
    ModelConnectionError,
    ModelHTTPError,
    ModelQuotaExceededError,
    ModelRateLimitError,
    ModelServerError,
    ModelUnavailableError,
)
from pydantic_ai.models import Model
from pydantic_ai.models.fallback import FallbackModel
from pydantic_ai.models.google import GoogleModel
from pydantic_ai.models.wrapper import WrapperModel
from pydantic_ai.providers.google import GoogleProvider

from app.config import get_settings

PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite"
# gemini-flash-lite-latest currently resolves to gemini-3.5-flash-lite, so it would
# share an outage with the primary. gemini-3.1-flash-lite is a separate model.
FALLBACK_GEMINI_MODEL = "gemini-3.1-flash-lite"

RETRY_ATTEMPTS = 3
RETRY_BASE_DELAY_S = 0.5
RETRY_MAX_DELAY_S = 4.0
REQUEST_TIMEOUT_S = 30

TRANSIENT_STATUS_CODES = frozenset({408, 429, 500, 502, 503, 504})

BUSY_MESSAGE = "Gemini is busy right now. Try again in a minute, or use Replay."
FAILED_MESSAGE = "The live model run failed before it finished. Try again, or use Replay."


def is_transient_model_error(exc: BaseException) -> bool:
    """Whether retrying or falling back could plausibly succeed."""
    if isinstance(exc, FallbackExceptionGroup):
        return any(is_transient_model_error(e) for e in exc.exceptions)
    if isinstance(exc, ModelQuotaExceededError):
        return False
    if isinstance(exc, ModelUnavailableError | ModelRateLimitError | ModelServerError | ModelConnectionError):
        return True
    if isinstance(exc, ModelHTTPError):
        return exc.status_code in TRANSIENT_STATUS_CODES
    if isinstance(exc, ModelAPIError):
        return False
    return isinstance(exc, TimeoutError | ConnectionError)


def is_model_error(exc: BaseException) -> bool:
    if isinstance(exc, FallbackExceptionGroup):
        return all(is_model_error(e) for e in exc.exceptions)
    return isinstance(exc, ModelAPIError | TimeoutError | ConnectionError)


def retry_delay(attempt: int, retry_after: float | None = None) -> float:
    """Exponential backoff with jitter. attempt is 1 for the first retry."""
    delay = min(RETRY_MAX_DELAY_S, RETRY_BASE_DELAY_S * 2 ** (attempt - 1))
    delay = delay / 2 + random.uniform(0, delay / 2)
    if retry_after is not None and 0 < retry_after <= RETRY_MAX_DELAY_S:
        delay = max(delay, retry_after)
    return delay


@dataclass
class RetryingModel(WrapperModel):
    """Retries transient failures of the wrapped model before giving up."""

    attempts: int = RETRY_ATTEMPTS
    retries_made: int = field(default=0, init=False)

    async def request(self, messages, model_settings, model_request_parameters):  # type: ignore[no-untyped-def]
        for attempt in range(1, self.attempts + 1):
            try:
                return await self.wrapped.request(messages, model_settings, model_request_parameters)
            except Exception as exc:
                if attempt == self.attempts or not is_transient_model_error(exc):
                    raise
                self.retries_made += 1
                await asyncio.sleep(retry_delay(attempt, getattr(exc, "retry_after", None)))
        raise AssertionError("unreachable")


@dataclass
class LiveModel:
    """The model handed to the agent, plus what it was asked to use."""

    model: Model | str
    label: str
    primary: str
    fallback: str | None
    retrying: list[RetryingModel]


def build_live_model() -> LiveModel:
    settings = get_settings()
    configured = settings.agent_model

    if configured and not configured.startswith("google:"):
        return LiveModel(model=configured, label=configured, primary=configured, fallback=None, retrying=[])

    if not configured and not settings.gemini_api_key and settings.groq_api_key:
        name = "groq:llama-3.3-70b-versatile"
        return LiveModel(model=name, label=name, primary=name, fallback=None, retrying=[])

    primary = configured.removeprefix("google:") if configured else PRIMARY_GEMINI_MODEL
    if not settings.gemini_api_key:
        raise RuntimeError(
            "No live model API key configured. Set GEMINI_API_KEY or GROQ_API_KEY, or use replay/stub mode."
        )

    fallback = FALLBACK_GEMINI_MODEL if FALLBACK_GEMINI_MODEL != primary else None
    provider = GoogleProvider(api_key=settings.gemini_api_key or None)
    model_settings = {"timeout": REQUEST_TIMEOUT_S}

    primary_retry = RetryingModel(GoogleModel(primary, provider=provider, settings=model_settings))
    retrying = [primary_retry]
    model: Model = primary_retry
    if fallback:
        fallback_retry = RetryingModel(GoogleModel(fallback, provider=provider, settings=model_settings))
        retrying.append(fallback_retry)
        model = FallbackModel(primary_retry, fallback_retry, fallback_on=is_transient_model_error)

    return LiveModel(
        model=model,
        label=f"google:{primary}",
        primary=f"google:{primary}",
        fallback=f"google:{fallback}" if fallback else None,
        retrying=retrying,
    )


def describe_models(answered: list[str], live: LiveModel) -> str:
    """Label for the run record: which model actually answered."""
    if not answered:
        return live.label
    prefix = "google:" if live.primary.startswith("google:") else ""
    names = [n if ":" in n or not prefix else prefix + n for n in answered]
    label = ", ".join(names)
    if live.fallback and any(n == live.fallback for n in names):
        label += f" (fallback for {live.primary})"
    return label
