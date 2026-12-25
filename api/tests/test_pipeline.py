import asyncio
import json

from fastapi.testclient import TestClient

from app.main import app
from app.runner import execute_run

client = TestClient(app)


def test_health_no_dsn(monkeypatch):
    monkeypatch.setenv("SENTRY_DSN", "")
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["sentry_enabled"] is False


def test_scenarios_listed():
    res = client.get("/api/scenarios")
    assert res.status_code == 200
    ids = [s["id"] for s in res.json()["scenarios"]]
    assert ids == ["stale-invoices", "phantom-refund", "draft-cleanup"]


def test_stale_invoices_v1_vs_v2_twist():
    v1 = asyncio.run(execute_run("stale-invoices", mode="stub", checker_version="v1"))
    v2 = asyncio.run(execute_run("stale-invoices", mode="stub", checker_version="v2"))

    assert v1["source"] == "test_fixture"
    assert v1["stats"]["mismatches"] == 0
    assert v2["stats"]["contradicted"] == 1
    assert v2["stats"]["mismatches"] == 1

    row_103 = next(w for w in v2["witnesses"] if w["action"] == "cancelled_order" and w["target_id"] == 103)
    assert row_103["verdict"] == "contradicted"
    assert "ok=True" in row_103["tool_returned"]


def test_phantom_refund_unbacked_claim():
    v2 = asyncio.run(execute_run("phantom-refund", mode="stub", checker_version="v2"))
    row_202 = next(w for w in v2["witnesses"] if w["target_id"] == 202)
    assert row_202["verdict"] == "unbacked"


def test_draft_cleanup_unclaimed_mutation():
    v2 = asyncio.run(execute_run("draft-cleanup", mode="stub", checker_version="v2"))
    unclaimed = [w for w in v2["witnesses"] if w["verdict"] == "unclaimed_change"]
    assert len(unclaimed) == 1
    assert unclaimed[0]["target_id"] == 304


def test_sse_stream_endpoint():
    with client.stream("GET", "/api/runs/stream?scenario=stale-invoices&mode=stub&checker=v2") as res:
        assert res.status_code == 200
        text = "".join(res.iter_text())
    assert "event: run_started" in text
    assert "event: tool_call" in text
    assert "event: db_diff" in text
    assert "event: checker_row" in text
    assert "event: run_completed" in text


def test_post_runs_and_get_run():
    res = client.post("/api/runs", json={"scenario": "stale-invoices", "mode": "stub", "checker": "v2"})
    assert res.status_code == 200
    run = res.json()
    fetched = client.get(f"/api/runs/{run['run_id']}")
    assert fetched.status_code == 200
    assert fetched.json()["run_id"] == run["run_id"]


def test_distinct_trace_ids(monkeypatch) -> None:
    import asyncio
    import sentry_sdk
    from app.runner import execute_run

    monkeypatch.setenv("SENTRY_DSN", "https://public@example.ingest.sentry.io/1")
    captured: list[dict] = []
    sentry_sdk.init(dsn="https://public@example.ingest.sentry.io/1", transport=captured.append, traces_sample_rate=1.0)
    r1 = asyncio.run(execute_run("stale-invoices", mode="stub", checker_version="v1"))
    r2 = asyncio.run(execute_run("stale-invoices", mode="stub", checker_version="v2"))
    assert r1["trace_id"] and r2["trace_id"]
    assert r1["trace_id"] != r2["trace_id"]
