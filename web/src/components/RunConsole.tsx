"use client";

import Link from "next/link";
import { useState } from "react";
import { ExternalLink, Play, RotateCcw } from "lucide-react";
import { buildStreamUrl } from "@/lib/api";
import type { CheckerVersion, HealthInfo, RunMode, RunResult, Scenario } from "@/lib/types";
import { EventFeed, type FeedEvent } from "./EventFeed";
import { WitnessTable } from "./WitnessTable";

interface RunConsoleProps {
  scenarios: Scenario[];
  initialRun: RunResult | null;
  health: HealthInfo | null;
}

export function RunConsole({ scenarios, initialRun, health }: RunConsoleProps) {
  const [scenarioId, setScenarioId] = useState(initialRun?.scenario_id || scenarios[0]?.id || "stale-invoices");
  const [mode, setMode] = useState<RunMode>("replay");
  const [checker, setChecker] = useState<CheckerVersion>(initialRun?.checker_version || "v2");
  const [activeRun, setActiveRun] = useState<RunResult | null>(initialRun);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<FeedEvent[]>([]);

  const selectedScenario = scenarios.find((s) => s.id === scenarioId);
  const liveReady = health?.live_ready ?? false;

  function startRun() {
    if (running) return;
    setRunning(true);
    setError(null);
    setEvents([]);

    const url = buildStreamUrl(scenarioId, mode, checker);
    const es = new EventSource(url);
    let seq = 0;

    const push = (type: string, detail: string) => {
      seq += 1;
      setEvents((prev) => [...prev, { id: seq + "-" + type, type, detail }]);
    };

    es.addEventListener("run_started", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data);
      push("started", data.run_id + " (" + data.mode + ")");
    });

    es.addEventListener("tool_call", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data);
      push("tool", data.tool_name + "(" + JSON.stringify(data.args) + ")");
    });

    es.addEventListener("db_diff", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data);
      push("db_diff", data.changes.length + " database row change(s) observed");
    });

    es.addEventListener("checker_row", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data);
      push("witness.check", data.action + " #" + data.target_id + " -> " + data.verdict);
    });

    es.addEventListener("run_completed", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as RunResult;
      setActiveRun(data);
      push("done", data.stats.mismatches + " mismatch(es) across " + data.stats.total_rows + " record(s)");
      setRunning(false);
      es.close();
    });

    es.addEventListener("run_error", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data);
      setError(data.detail || "The run failed.");
      setRunning(false);
      es.close();
    });

    es.onerror = () => {
      setError("Could not reach the backend stream. Check that the API server is running, or switch to replay mode.");
      setRunning(false);
      es.close();
    };
  }

  const toggleClass = (active: boolean) =>
    "min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-sm font-medium " +
    (active
      ? "border-[var(--text)] bg-[var(--surface-alt)] text-[var(--text)]"
      : "border-[var(--line)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-alt)]");

  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Run configuration" className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="scenario-select" className="block text-sm font-semibold text-[var(--text)]">Scenario</label>
            <select
              id="scenario-select"
              value={scenarioId}
              onChange={(e) => setScenarioId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
            {selectedScenario && (
              <p className="mt-2 mb-0 text-xs text-[var(--text-muted)]">{selectedScenario.summary}</p>
            )}
          </div>

          <div className="md:col-span-3">
            <span className="block text-sm font-semibold text-[var(--text)]">Checker release</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Checker release">
              {(["v1", "v2"] as const).map((ver) => (
                <button key={ver} type="button" onClick={() => setChecker(ver)} aria-pressed={checker === ver} className={toggleClass(checker === ver)}>
                  {ver === "v1" ? "v1 (tool only)" : "v2 (DB diff)"}
                </button>
              ))}
            </div>
            <p className="mt-2 mb-0 text-xs text-[var(--text-muted)]">
              {checker === "v1" ? "Trusts tool ok=True responses." : "Verifies claims against actual SQLite row changes."}
            </p>
          </div>

          <div className="md:col-span-4">
            <span className="block text-sm font-semibold text-[var(--text)]">Execution mode</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Execution mode">
              <button type="button" onClick={() => setMode("replay")} aria-pressed={mode === "replay"} className={toggleClass(mode === "replay")}>
                Replay (default)
              </button>
              <button type="button" onClick={() => setMode("live")} aria-pressed={mode === "live"} className={toggleClass(mode === "live")}>
                Live model
              </button>
            </div>
            <p className="mt-2 mb-0 text-xs text-[var(--text-muted)]">
              {mode === "replay"
                ? "Runs saved evidence with no API key required."
                : liveReady
                ? "Calls the live model (rate-limited to protect free quota)."
                : "No live model API key is configured on this server yet."}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={startRun}
              disabled={running}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {running ? <RotateCcw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              <span>{running ? "Running check…" : "Run the agent"}</span>
            </button>
            {activeRun && (
              <Link
                href={"/runs/" + encodeURIComponent(activeRun.run_id)}
                className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] border border-[var(--line)] px-4 py-2 text-sm font-medium text-[var(--text)] no-underline hover:bg-[var(--surface-alt)]"
              >
                Open run permalink
              </Link>
            )}
          </div>

          {activeRun?.trace_url ? (
            <a
              href={activeRun.trace_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--text)] underline underline-offset-4"
            >
              <span>View trace in Sentry</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {activeRun?.trace_id ? "Trace " + activeRun.trace_id : "Sentry DSN unset (local no-op mode)"}
            </span>
          )}
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-[var(--radius-sm)] border border-[var(--danger)] bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)]">
            {error}
          </div>
        )}
      </section>

      <EventFeed events={events} />

      {activeRun && (
        <section aria-label="Witness ledger" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="m-0 text-2xl font-semibold">{activeRun.scenario_title}</h2>
              <p className="mt-1 mb-0 max-w-[65ch] text-sm text-[var(--text-muted)]">{activeRun.summary}</p>
            </div>
            <dl className="m-0 flex flex-wrap gap-6 text-sm tabular-nums">
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Release</dt>
                <dd className="m-0 font-mono text-xs font-medium text-[var(--text)]">{activeRun.release}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Mismatches</dt>
                <dd className="m-0 font-mono text-xs font-semibold text-[var(--text)]">{activeRun.stats.mismatches} of {activeRun.stats.total_rows}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Duration</dt>
                <dd className="m-0 font-mono text-xs text-[var(--text)]">{activeRun.duration_ms} ms</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Tokens</dt>
                <dd className="m-0 font-mono text-xs text-[var(--text)]">{activeRun.input_tokens} in / {activeRun.output_tokens} out</dd>
              </div>
            </dl>
          </div>

          {activeRun.source === "test_fixture" && (
            <p className="m-0 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-alt)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
              <strong className="text-[var(--text)]">Local test fixture:</strong> produced by the Pydantic AI FunctionModel stub against a real in-memory SQLite database. Not a live LLM run. Model: <span className="font-mono">{activeRun.model}</span>.
            </p>
          )}

          <WitnessTable rows={activeRun.witnesses} />
        </section>
      )}
    </div>
  );
}
