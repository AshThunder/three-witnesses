import "server-only";
import { headers } from "next/headers";
import type { BeforeAfterPair, HealthInfo, RunResult, Scenario } from "./types";

const LOCAL_API_ORIGIN = "http://127.0.0.1:8000";

function stripSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function withHttps(host: string): string {
  return /^https?:\/\//.test(host) ? stripSlash(host) : `https://${stripSlash(host)}`;
}

/**
 * Where the server-side render should reach the FastAPI backend.
 *
 * Local dev: the backend runs on its own port, so use API_ORIGIN (default
 * http://127.0.0.1:8000).
 *
 * On Vercel both services share one deployment and /api/* is routed to FastAPI,
 * so the backend is reachable on the same host the visitor requested. Prefer
 * that host (works for production and preview URLs), then the production
 * domain, then the deployment URL.
 */
async function serverOrigin(): Promise<string> {
  if (!process.env.VERCEL) {
    return stripSlash(process.env.API_ORIGIN || LOCAL_API_ORIGIN);
  }

  try {
    const h = await headers();
    const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
    if (host) {
      const proto = (h.get("x-forwarded-proto") || "https").split(",")[0].trim() || "https";
      return `${proto}://${host}`;
    }
  } catch {
    // headers() is unavailable outside a request (e.g. build time); fall through.
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return withHttps(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (process.env.VERCEL_URL) return withHttps(process.env.VERCEL_URL);
  return stripSlash(process.env.API_ORIGIN || LOCAL_API_ORIGIN);
}

async function apiUrl(path: string): Promise<string> {
  if (typeof window === "undefined") {
    return `${await serverOrigin()}${path}`;
  }
  return path;
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(await apiUrl(path), { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchHealth(): Promise<HealthInfo | null> {
  return getJson<HealthInfo>("/api/health");
}

export async function fetchScenarios(): Promise<Scenario[]> {
  const data = await getJson<{ scenarios: Scenario[] }>("/api/scenarios");
  return data?.scenarios ?? [];
}

export async function fetchSamples(): Promise<RunResult[]> {
  const data = await getJson<{ runs: RunResult[] }>("/api/samples");
  return data?.runs ?? [];
}

export async function fetchRun(runId: string): Promise<RunResult | null> {
  return getJson<RunResult>(`/api/runs/${encodeURIComponent(runId)}`);
}

export async function fetchBeforeAfter(): Promise<BeforeAfterPair[]> {
  const data = await getJson<{ pairs: BeforeAfterPair[] }>("/api/before-after");
  return data?.pairs ?? [];
}

