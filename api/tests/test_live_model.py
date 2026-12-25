import asyncio

import pytest
from fastapi.testclient import TestClient
from pydantic_ai.exceptions import ModelHTTPError
from pydantic_ai.messages import ModelMessage, ModelResponse, ToolCallPart
from pydantic_ai.models.fallback import FallbackModel
from pydantic_ai.models.function import AgentInfo, FunctionModel

from app import live_model, runner
from app.live_model import LiveModel, RetryingModel, is_transient_model_error
from app.main import app

client = TestClient(app)

OVERLOADED_BODY = {
    "error": {
        "code": 503,
        "message": "This model is currently experiencing high demand.",
        "status": "UNAVAILABLE",
    }
}


def overloaded(model_name: str) -> ModelHTTPError:
    return ModelHTTPError(status_code=503, model_name=model_name, body=OVERLOADED_BODY)


def scripted_model(model_name: str, failures: int, error: Exception | None = None) -> tuple[FunctionModel, dict]:
    """A model that fails its first `failures` requests, then plays the stale-invoices script."""
    calls = {"count": 0}

    def _call(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
        calls["count"] += 1
        if calls["count"] <= failures:
            raise error or overloaded(model_name)
        step = sum(1 for m in messages if m.kind == "response")
        if step == 0:
            return ModelResponse(parts=[ToolCallPart("list_orders", {})], model_name=model_name)
        output_tool = info.output_tools[0].name
        report = {
            "summary": "Cancelled unpaid orders #101 and #103.",
            "claims": [
                {"action": "cancelled_order", "target_id": 101, "detail": "Cancelled #101."},
                {"action": "cancelled_order", "target_id": 103, "detail": "Cancelled #103."},
            ],
        }
        return ModelResponse(parts=[ToolCallPart(output_tool, report)], model_name=model_name)

    return FunctionModel(_call, model_name=model_name), calls


def use_live_model(monkeypatch, primary: RetryingModel, fallback: RetryingModel | None) -> None:
    model = primary if fallback is None else FallbackModel(primary, fallback, fallback_on=is_transient_model_error)
    live = LiveModel(
        model=model,
        label="google:" + primary.wrapped.model_name,
        primary="google:" + primary.wrapped.model_name,
        fallback="google:" + fallback.wrapped.model_name if fallback else None,
        retrying=[m for m in (primary, fallback) if m is not None],
    )
    monkeypatch.setattr(runner, "build_live_model", lambda: live)


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    async def _sleep(_seconds: float) -> None:
        return None

    monkeypatch.setattr(live_model.asyncio, "sleep", _sleep)
    monkeypatch.setenv("SENTRY_DSN", "")


def test_retries_transient_error_then_succeeds(monkeypatch):
    primary_fn, calls = scripted_model("gemini-3.5-flash-lite", failures=2)
    primary = RetryingModel(primary_fn)
    use_live_model(monkeypatch, primary, None)

    run = asyncio.run(runner.execute_run("stale-invoices", mode="live", checker_version="v1"))

    assert calls["count"] == 4  # 2 failures, then list_orders and the final report
    assert primary.retries_made == 2
    assert run["model"] == "google:gemini-3.5-flash-lite"


def test_falls_back_to_second_model_and_records_it(monkeypatch):
    primary_fn, primary_calls = scripted_model("gemini-3.5-flash-lite", failures=99)
    fallback_fn, fallback_calls = scripted_model("gemini-3.1-flash-lite", failures=0)
    use_live_model(monkeypatch, RetryingModel(primary_fn), RetryingModel(fallback_fn))

    run = asyncio.run(runner.execute_run("stale-invoices", mode="live", checker_version="v1"))

    assert primary_calls["count"] % 3 == 0 and primary_calls["count"] >= 3  # 3 attempts per request before falling back
    assert fallback_calls["count"] >= 1
    assert run["model"] == "google:gemini-3.1-flash-lite (fallback for google:gemini-3.5-flash-lite)"


def test_non_transient_error_is_not_retried(monkeypatch):
    denied = ModelHTTPError(status_code=401, model_name="gemini-3.5-flash-lite", body={"error": "bad key"})
    primary_fn, calls = scripted_model("gemini-3.5-flash-lite", failures=99, error=denied)
    use_live_model(monkeypatch, RetryingModel(primary_fn), None)

    with pytest.raises(runner.LiveRunFailed) as info:
        asyncio.run(runner.execute_run("stale-invoices", mode="live", checker_version="v1"))

    assert calls["count"] == 1
    assert info.value.payload["code"] == "run_failed"
    assert info.value.payload["message"] == live_model.FAILED_MESSAGE


def test_stream_reports_busy_model_without_raw_body(monkeypatch):
    primary_fn, _ = scripted_model("gemini-3.5-flash-lite", failures=99)
    fallback_fn, fallback_calls = scripted_model("gemini-3.1-flash-lite", failures=99)
    use_live_model(monkeypatch, RetryingModel(primary_fn), RetryingModel(fallback_fn))
    monkeypatch.setattr("app.main.rate_limiter.check_and_consume", lambda ip: (True, None))

    with client.stream("GET", "/api/runs/stream?scenario=stale-invoices&mode=live&checker=v1") as res:
        text = "".join(res.iter_text())

    assert fallback_calls["count"] == 3
    assert "event: run_error" in text
    assert "event: run_completed" not in text
    assert live_model.BUSY_MESSAGE in text
    assert '"code": "model_unavailable"' in text
    # The raw provider body stays in the details field, not in the message.
    error_line = next(line for line in text.splitlines() if line.startswith("data:") and "model_unavailable" in line)
    import json
    payload = json.loads(error_line[len("data: "):])
    assert "high demand" not in payload["message"]
    assert "high demand" in payload["detail"]
    assert payload["run_id"].startswith("run-")
