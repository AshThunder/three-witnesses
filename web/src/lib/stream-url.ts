import type { CheckerVersion, RunMode } from "./types";

/** Client-safe: the browser calls the backend on the same origin via /api/*. */
export function buildStreamUrl(scenario: string, mode: RunMode, checker: CheckerVersion): string {
  const params = new URLSearchParams({ scenario, mode, checker });
  return `/api/runs/stream?${params.toString()}`;
}
