from __future__ import annotations

import asyncio
import json
from pathlib import Path
from app.telemetry import init_sentry
from app.runner import execute_run

OUT = Path(__file__).resolve().parents[2] / "evidence"

RUNS = [
    ("stale-invoices", "v1", "before"),
    ("stale-invoices", "v2", "after"),
    ("phantom-refund", "v2", "after"),
    ("draft-cleanup", "v2", "after"),
]


async def main() -> None:
    for sid, ver, env_name in RUNS:
        out_path = OUT / f"{sid}-{ver}-live.json"
        if out_path.exists():
            rec = json.loads(out_path.read_text(encoding="utf-8"))
            tag = "EXISTING"
        else:
            init_sentry(release=f"three-witnesses@{ver}", environment=env_name)
            rec = await execute_run(sid, mode="live", checker_version=ver)
            rec["environment"] = env_name
            out_path.write_text(json.dumps(rec, indent=2), encoding="utf-8")
            tag = "NEW"
        print(
            f"[{tag}] {sid} {ver} ({env_name}) | run={rec['run_id']} | trace={rec['trace_id']} "
            f"| ms={rec['duration_ms']} | tok={rec['input_tokens']}/{rec['output_tokens']} | stats={rec['stats']}"
        )
        for w in rec["witnesses"]:
            print(
                f"   - {w['action']} #{w['target_id']} -> {w['verdict']} | agent={w['agent_said']!r} | tool={w['tool_returned']!r} | db={w['db_shows']!r}"
            )


if __name__ == "__main__":
    asyncio.run(main())
