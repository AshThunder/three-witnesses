import json
from pathlib import Path
from typing import Any

_HERE = Path(__file__).resolve()
# Local checkout: <repo>/evidence. On Vercel the Python service root is api/, so the
# repo-level evidence folder is not bundled; api/evidence holds a copy of it.
_CANDIDATES = [_HERE.parents[2] / "evidence", _HERE.parents[1] / "evidence"]
EVIDENCE_DIR = next((c for c in _CANDIDATES if c.is_dir()), _CANDIDATES[0])
ROOT_DIR = EVIDENCE_DIR.parent
FIXTURES_DIR = EVIDENCE_DIR / "fixtures"


def _load_json_files(directory: Path) -> list[dict[str, Any]]:
    if not directory.exists():
        return []
    items: list[dict[str, Any]] = []
    for path in sorted(directory.glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict) and "run_id" in data:
                items.append(data)
        except Exception:
            continue
    return items


def load_recorded_runs() -> list[dict[str, Any]]:
    by_key: dict[tuple[str, str], dict[str, Any]] = {}
    for run in _load_json_files(FIXTURES_DIR):
        key = (str(run.get("scenario_id", "")), str(run.get("checker_version", "")))
        by_key[key] = run
    for run in _load_json_files(EVIDENCE_DIR):
        key = (str(run.get("scenario_id", "")), str(run.get("checker_version", "")))
        by_key[key] = run
    return list(by_key.values())


def find_recorded_run(scenario_id: str, checker_version: str) -> dict[str, Any] | None:
    for run in load_recorded_runs():
        if run.get("scenario_id") == scenario_id and run.get("checker_version") == checker_version:
            return run
    return None


def find_run_by_id(run_id: str) -> dict[str, Any] | None:
    for run in load_recorded_runs():
        if run.get("run_id") == run_id:
            return run
    return None
