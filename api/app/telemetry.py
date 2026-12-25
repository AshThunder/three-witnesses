from contextlib import contextmanager
from typing import Any, Iterator

import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from sentry_sdk.integrations.pydantic_ai import PydanticAIIntegration
from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration

from app.config import get_settings

_initialized = False


def init_sentry(release: str | None = None, environment: str | None = None) -> bool:
    global _initialized
    settings = get_settings()
    if not settings.sentry_dsn:
        return False
    if _initialized and release is None and environment is None:
        return True

    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        traces_sample_rate=1.0,
        release=release or settings.sentry_release,
        environment=environment or settings.sentry_environment,
        data_collection={"gen_ai": {"inputs": True, "outputs": True}},
        integrations=[
            FastApiIntegration(),
            SqlalchemyIntegration(),
            PydanticAIIntegration(),
        ],
    )
    _initialized = True
    return True


def is_sentry_enabled() -> bool:
    return bool(get_settings().sentry_dsn)


@contextmanager
def conversation_scope(
    conversation_id: str,
    checker_version: str,
    scenario_id: str,
    mode: str,
) -> Iterator[None]:
    if not is_sentry_enabled():
        yield
        return
    with sentry_sdk.new_scope() as scope:
        if sentry_sdk.get_current_span() is None:
            scope.set_new_propagation_context()
        scope.set_attribute("gen_ai.conversation.id", conversation_id)
        scope.set_tag("witness.checker_version", checker_version)
        scope.set_tag("witness.scenario", scenario_id)
        scope.set_tag("witness.mode", mode)
        yield


def emit_checker_span(
    claim_index: int,
    checker_version: str,
    attributes: dict[str, Any],
) -> None:
    if not is_sentry_enabled():
        return
    span_attrs: dict[str, Any] = {"sentry.op": "witness.check"}
    for key, value in attributes.items():
        if value is not None:
            span_attrs[key] = value
    with sentry_sdk.start_span(
        name=f"witness.check {checker_version} #{claim_index}",
        attributes=span_attrs,
    ):
        pass


def current_trace_id() -> str | None:
    if not is_sentry_enabled():
        return None
    span = sentry_sdk.get_current_span()
    if span is None:
        return None
    trace_id = getattr(span, "trace_id", None)
    return str(trace_id) if trace_id else None


def build_trace_url(trace_id: str | None) -> str | None:
    settings = get_settings()
    if not trace_id or not settings.sentry_org_slug:
        return None
    return f"https://{settings.sentry_org_slug}.sentry.io/explore/traces/trace/{trace_id}/"


def flush_telemetry(timeout: float = 2.0) -> None:
    if is_sentry_enabled():
        sentry_sdk.flush(timeout=timeout)
