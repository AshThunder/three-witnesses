import json
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[2]
EVIDENCE_DIR = ROOT_DIR / "evidence"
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
