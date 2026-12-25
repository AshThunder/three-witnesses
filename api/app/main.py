import asyncio
import json
from typing import Any, AsyncIterator

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.checker import CheckerVersion
from app.config import APP_NAME, get_settings
from app.limits import rate_limiter
from app.replay import find_run_by_id, load_recorded_runs
from app.runner import LiveRunFailed, RunMode, execute_run, get_cached_run
from app.scenarios import SCENARIOS, list_scenarios
from app.telemetry import init_sentry, is_sentry_enabled

init_sentry()

app = FastAPI(title=APP_NAME, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*", "sentry-trace", "baggage"],
)


class CreateRunRequest(BaseModel):
    scenario: str = "stale-invoices"
    mode: RunMode = "replay"
    checker: CheckerVersion = "v2"


@app.get("/api/health")
def health() -> dict[str, Any]:
    settings = get_settings()
    live_ready = bool(settings.gemini_api_key or settings.groq_api_key) and settings.live_mode_enabled
    return {
        "status": "ok",
        "app_name": settings.app_name,
        "release": settings.sentry_release,
        "environment": settings.sentry_environment,
        "sentry_enabled": is_sentry_enabled(),
        "live_ready": live_ready,
    }


@app.get("/api/scenarios")
def scenarios() -> dict[str, Any]:
    return {"scenarios": list_scenarios()}


@app.get("/api/samples")
def samples() -> dict[str, Any]:
    runs = load_recorded_runs()
    return {"runs": runs}


@app.get("/api/before-after")
def before_after() -> dict[str, Any]:
    runs = load_recorded_runs()
    grouped: dict[str, dict[str, Any]] = {}
    for run in runs:
        sid = run["scenario_id"]
        grouped.setdefault(sid, {"scenario_id": sid, "scenario_title": run.get("scenario_title", sid), "v1": None, "v2": None})
        ver = run.get("checker_version")
        if ver in ("v1", "v2"):
            grouped[sid][ver] = run
    return {"pairs": list(grouped.values())}


@app.post("/api/runs")
async def create_run(body: CreateRunRequest, request: Request) -> dict[str, Any]:
    if body.scenario not in SCENARIOS:
        raise HTTPException(status_code=404, detail=f"Unknown scenario: {body.scenario}")
    if body.mode == "live":
        client_ip = request.client.host if request.client else "unknown"
        ok, msg = rate_limiter.check_and_consume(client_ip)
        if not ok:
            raise HTTPException(status_code=429, detail=msg)
    try:
        return await execute_run(scenario_id=body.scenario, mode=body.mode, checker_version=body.checker)
    except LiveRunFailed as exc:
        raise HTTPException(status_code=503, detail=exc.payload) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/runs/stream")
async def stream_run(
    request: Request,
    scenario: str = Query("stale-invoices"),
    mode: RunMode = Query("replay"),
    checker: CheckerVersion = Query("v2"),
) -> StreamingResponse:
    if scenario not in SCENARIOS:
        raise HTTPException(status_code=404, detail=f"Unknown scenario: {scenario}")
    if mode == "live":
        client_ip = request.client.host if request.client else "unknown"
        ok, msg = rate_limiter.check_and_consume(client_ip)
        if not ok:
            raise HTTPException(status_code=429, detail=msg)

    queue: asyncio.Queue[tuple[str, dict[str, Any]] | None] = asyncio.Queue()

    def sink(event_type: str, payload: dict[str, Any]) -> None:
        queue.put_nowait((event_type, payload))

    async def producer() -> None:
        try:
            await execute_run(scenario_id=scenario, mode=mode, checker_version=checker, emit=sink)
        except LiveRunFailed as exc:
            queue.put_nowait(("run_error", exc.payload))
        except Exception as exc:
            queue.put_nowait(("run_error", {"code": "run_failed", "message": "The run failed before it finished.", "detail": f"{type(exc).__name__}: {exc}"}))
        finally:
            queue.put_nowait(None)

    async def event_stream() -> AsyncIterator[str]:
        task = asyncio.create_task(producer())
        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                event_type, payload = item
                yield f"event: {event_type}\ndata: {json.dumps(payload)}\n\n"
        finally:
            if not task.done():
                task.cancel()

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/runs/{run_id}")
def get_run(run_id: str) -> dict[str, Any]:
    run = get_cached_run(run_id) or find_run_by_id(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found.")
    return run
