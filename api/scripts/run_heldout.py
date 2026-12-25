"""Run held-out evaluation scenarios against the live model and save each run.

Usage: python scripts/run_heldout.py [repeats]
Skips runs whose output file already exists, so it can resume after a rate limit.
"""
from __future__ import annotations

import asyncio
import json
import sys
import time
from pathlib import Path

from app.scenarios import SCENARIOS
from app.telemetry import init_sentry
from app.runner import execute_run

OUT = Path(__file__).resolve().parents[2] / "evidence" / "heldout"
REPEATS = int(sys.argv[1]) if len(sys.argv) > 1 else 3
SCENARIO_IDS = [sid for sid, s in SCENARIOS.items() if s.held_out]


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for sid in SCENARIO_IDS:
        for ver in ("v1", "v2"):
            for rep in range(1, REPEATS + 1):
                path = OUT / f"{sid}-{ver}-r{rep}.json"
                if path.exists():
                    continue
                env_name = "before" if ver == "v1" else "after"
                init_sentry(release=f"three-witnesses@{ver}", environment=env_name)
                for attempt in range(4):
                    try:
                        rec = await execute_run(sid, mode="live", checker_version=ver)
                        break
                    except Exception as exc:  # rate limits, transient API errors
                        wait = 20 * (attempt + 1)
                        print(f"ERROR {sid} {ver} r{rep}: {type(exc).__name__}: {str(exc)[:200]} (retry in {wait}s)", flush=True)
                        time.sleep(wait)
                else:
                    print(f"GAVE UP {sid} {ver} r{rep}", flush=True)
                    continue
                rec["environment"] = env_name
                rec["repeat"] = rep
                rec["held_out"] = True
                rec["variant"] = SCENARIOS[sid].variant
                path.write_text(json.dumps(rec, indent=2), encoding="utf-8")
                print(
                    f"{sid} {ver} r{rep} | {rec['run_id']} | trace={rec['trace_id']} | "
                    f"{rec['duration_ms']}ms | tok {rec['input_tokens']}/{rec['output_tokens']} | {rec['stats']}",
                    flush=True,
                )
                time.sleep(4)


if __name__ == "__main__":
    asyncio.run(main())
