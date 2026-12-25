import type { RunResult } from "./types";

/**
 * Browser-side copy of runs this visitor just watched.
 *
 * On Vercel each serverless instance keeps finished live runs in its own
 * memory, so /api/runs/<id> can 404 when a later request lands on another
 * instance. The stream's final run_completed payload already holds the full
 * run, so the console saves it here and the run page can fall back to it.
 */
const PREFIX = "three-witnesses:run:";
const INDEX = "three-witnesses:runs";
const MAX_RUNS = 20;

export function saveRunLocally(run: RunResult): void {
  try {
    localStorage.setItem(PREFIX + run.run_id, JSON.stringify(run));
    const ids: string[] = JSON.parse(localStorage.getItem(INDEX) || "[]");
    const next = [run.run_id, ...ids.filter((id) => id !== run.run_id)];
    for (const old of next.slice(MAX_RUNS)) localStorage.removeItem(PREFIX + old);
    localStorage.setItem(INDEX, JSON.stringify(next.slice(0, MAX_RUNS)));
  } catch {
    // Storage can be unavailable (private mode, blocked site data); ignore.
  }
}

export function loadRunLocally(runId: string): RunResult | null {
  try {
    const raw = localStorage.getItem(PREFIX + runId);
    if (!raw) return null;
    const run = JSON.parse(raw) as RunResult;
    return run && run.run_id === runId && Array.isArray(run.witnesses) ? run : null;
  } catch {
    return null;
  }
}
