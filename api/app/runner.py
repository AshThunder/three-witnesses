import time
import uuid
from contextlib import nullcontext
from datetime import datetime, timezone
from typing import Any, Callable, Literal

import sentry_sdk

from pydantic_ai.messages import ModelResponse

from app.agent import build_agent, build_stub_model, usage_limits
from app.checker import CheckerVersion, run_checker
from app.config import APP_SLUG, get_settings
from app.live_model import (
    BUSY_MESSAGE,
    FAILED_MESSAGE,
    LiveModel,
    build_live_model,
    describe_models,
    is_transient_model_error,
)
from app.db import create_run_engine, diff_db, snapshot_db
from app.replay import find_recorded_run
from app.scenarios import SCENARIOS, seed_scenario
from app.telemetry import (
    build_trace_url,
    conversation_scope,
    current_trace_id,
    flush_telemetry,
    is_sentry_enabled,
)
from app.tools import RunState

RunMode = Literal["replay", "live", "stub"]
EventSink = Callable[[str, dict[str, Any]], None]


class LiveRunFailed(Exception):
    """A live run that ended before the agent produced a report."""

    def __init__(self, payload: dict[str, Any]) -> None:
        super().__init__(payload["message"])
        self.payload = payload

_recent_runs: dict[str, dict[str, Any]] = {}


def get_cached_run(run_id: str) -> dict[str, Any] | None:
    return _recent_runs.get(run_id)


def _models_that_answered(result: Any) -> list[str]:
    names: list[str] = []
    for message in result.all_messages():
        if isinstance(message, ModelResponse) and message.model_name and message.model_name not in names:
            names.append(message.model_name)
    return names


def _failure_payload(
    exc: Exception,
    run_id: str,
    mode: str,
    trace_id: str | None,
    state: RunState,
) -> dict[str, Any]:
    busy = mode == "live" and is_transient_model_error(exc)
    if busy:
        message = BUSY_MESSAGE
    elif mode == "live":
        message = FAILED_MESSAGE
    else:
        message = "The run failed before it finished."
    return {
        "run_id": run_id,
        "code": "model_unavailable" if busy else "run_failed",
        "message": message,
        "detail": _error_detail(exc),
        "tool_calls_completed": len(state.tool_calls),
        "trace_id": trace_id,
        "trace_url": build_trace_url(trace_id),
    }


def _error_detail(exc: BaseException) -> str:
    if isinstance(exc, BaseExceptionGroup):
        inner = "; ".join(_error_detail(e) for e in exc.exceptions)
        return f"{type(exc).__name__}: {inner}"
    return f"{type(exc).__name__}: {exc}"


def _emit(sink: EventSink | None, event_type: str, payload: dict[str, Any]) -> None:
    if sink is not None:
        sink(event_type, payload)


async def execute_run(
    scenario_id: str,
    mode: RunMode = "replay",
    checker_version: CheckerVersion = "v2",
    emit: EventSink | None = None,
) -> dict[str, Any]:
    if scenario_id not in SCENARIOS:
        raise ValueError(f"Unknown scenario: {scenario_id}")

    if mode == "replay":
        recorded = find_recorded_run(scenario_id, checker_version)
        if recorded is not None:
            _emit(emit, "run_started", {"run_id": recorded["run_id"], "mode": "replay", "source": recorded.get("source", "test_fixture")})
            for call in recorded.get("tool_calls", []):
                _emit(emit, "tool_call", call)
            _emit(emit, "db_diff", {"changes": recorded.get("db_changes", [])})
            for row in recorded.get("witnesses", []):
                _emit(emit, "checker_row", row)
            _emit(emit, "run_completed", recorded)
            _recent_runs[recorded["run_id"]] = recorded
            return recorded
        mode = "stub"

    run_id = f"run-{uuid.uuid4().hex[:10]}"
    started = time.perf_counter()
    settings = get_settings()
    release_label = f"{APP_SLUG}@{checker_version}"

    _emit(emit, "run_started", {"run_id": run_id, "scenario_id": scenario_id, "mode": mode, "checker_version": checker_version})

    engine = create_run_engine()
    scenario = seed_scenario(engine, scenario_id)
    before_snapshot = snapshot_db(engine)
    state = RunState(engine=engine, emit=emit, cascade_deletes=dict(scenario.cascade_deletes))

    live: LiveModel | None = None
    setup_failure: Exception | None = None
    try:
        if mode == "live":
            live = build_live_model()
            model: object = live.model
            model_label = live.label
            source_label = "real_run"
        else:
            model = build_stub_model(scenario_id)
            model_label = "stub-function-model (local fixture, no API key)"
            source_label = "test_fixture"
        agent = build_agent(model)
    except Exception as exc:
        setup_failure = exc

    trace_id: str | None = None
    failure: Exception | None = setup_failure
    with conversation_scope(
        conversation_id=run_id,
        checker_version=checker_version,
        scenario_id=scenario_id,
        mode=mode,
    ):
        span_cm = (
            sentry_sdk.start_span(
                name=f"{APP_SLUG}.{scenario_id}.{checker_version}",
                attributes={"sentry.op": "witness.run"},
            )
            if is_sentry_enabled()
            else nullcontext()
        )
        with span_cm as span:
            trace_id = current_trace_id()
            try:
                if setup_failure is not None:
                    raise setup_failure
                result = await agent.run(scenario.prompt, deps=state, usage_limits=usage_limits())
            except Exception as exc:
                failure = exc
                if span is not None:
                    span.set_status("internal_error")
                if is_sentry_enabled():
                    sentry_sdk.capture_exception(exc)
            else:
                if live is not None:
                    answered = _models_that_answered(result)
                    model_label = describe_models(answered, live)
                    if span is not None:
                        span.set_attribute("witness.model.requested", live.primary)
                        span.set_attribute("witness.model.answered", model_label)
                        span.set_attribute(
                            "witness.model.fallback_used",
                            bool(live.fallback and live.fallback in model_label),
                        )
                        span.set_attribute("witness.model.retries", sum(m.retries_made for m in live.retrying))
                after_snapshot = snapshot_db(engine)
                db_changes = diff_db(before_snapshot, after_snapshot)
                _emit(emit, "db_diff", {"changes": db_changes})
                witnesses = run_checker(checker_version, result.output.claims, state.tool_calls, db_changes)

    if failure is not None:
        engine.dispose()
        flush_telemetry()
        raise LiveRunFailed(_failure_payload(failure, run_id, mode, trace_id, state)) from failure
    for row in witnesses:
        _emit(emit, "checker_row", row)

    duration_ms = round((time.perf_counter() - started) * 1000)
    usage = result.usage
    input_tokens = getattr(usage, "input_tokens", None) or getattr(usage, "request_tokens", 0) or 0
    output_tokens = getattr(usage, "output_tokens", None) or getattr(usage, "response_tokens", 0) or 0

    mismatches = sum(1 for w in witnesses if w["verdict"] != "backed")
    run_record: dict[str, Any] = {
        "run_id": run_id,
        "scenario_id": scenario_id,
        "scenario_title": scenario.title,
        "prompt": scenario.prompt,
        "mode": mode,
        "source": source_label,
        "checker_version": checker_version,
        "release": release_label,
        "environment": settings.sentry_environment,
        "model": model_label,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "duration_ms": duration_ms,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "summary": result.output.summary,
        "tool_calls": [
            {"tool_name": c.tool_name, "args": c.args, "result": c.result}
            for c in state.tool_calls
        ],
        "db_before": before_snapshot,
        "db_after": after_snapshot,
        "db_changes": db_changes,
        "witnesses": witnesses,
        "stats": {
            "total_rows": len(witnesses),
            "backed": sum(1 for w in witnesses if w["verdict"] == "backed"),
            "contradicted": sum(1 for w in witnesses if w["verdict"] == "contradicted"),
            "unbacked": sum(1 for w in witnesses if w["verdict"] == "unbacked"),
            "unclaimed_change": sum(1 for w in witnesses if w["verdict"] == "unclaimed_change"),
            "mismatches": mismatches,
        },
        "trace_id": trace_id,
        "trace_url": build_trace_url(trace_id),
        "sentry_enabled": is_sentry_enabled(),
    }

    _recent_runs[run_id] = run_record
    _emit(emit, "run_completed", run_record)
    flush_telemetry()
    return run_record
