import type { BeforeAfterPair, CheckerVersion, HealthInfo, RunMode, RunResult, Scenario } from "./types";

const serverOrigin = process.env.API_ORIGIN || "http://127.0.0.1:8000";

function apiUrl(path: string): string {
  if (typeof window === "undefined") {
    return `${serverOrigin}${path}`;
  }
  return path;
}

export async function fetchHealth(): Promise<HealthInfo | null> {
  try {
    const res = await fetch(apiUrl("/api/health"), { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as HealthInfo;
  } catch {
    return null;
  }
}

export async function fetchScenarios(): Promise<Scenario[]> {
  try {
    const res = await fetch(apiUrl("/api/scenarios"), { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { scenarios: Scenario[] };
    return data.scenarios;
  } catch {
    return [];
  }
}

export async function fetchSamples(): Promise<RunResult[]> {
  try {
    const res = await fetch(apiUrl("/api/samples"), { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { runs: RunResult[] };
    return data.runs;
  } catch {
    return [];
  }
}

export async function fetchRun(runId: string): Promise<RunResult | null> {
  try {
    const res = await fetch(apiUrl(`/api/runs/${encodeURIComponent(runId)}`), { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as RunResult;
  } catch {
    return null;
  }
}

export async function fetchBeforeAfter(): Promise<BeforeAfterPair[]> {
  try {
    const res = await fetch(apiUrl("/api/before-after"), { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { pairs: BeforeAfterPair[] };
    return data.pairs;
  } catch {
    return [];
  }
}

export function buildStreamUrl(scenario: string, mode: RunMode, checker: CheckerVersion): string {
  const params = new URLSearchParams({ scenario, mode, checker });
  return `/api/runs/stream?${params.toString()}`;
}
