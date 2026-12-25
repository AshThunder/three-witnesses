"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Play, RotateCcw } from "lucide-react";
import { buildStreamUrl } from "@/lib/stream-url";
import { saveRunLocally } from "@/lib/run-store";
import type { CheckerVersion, HealthInfo, RunMode, RunResult, Scenario } from "@/lib/types";
import { EventFeed, type FeedEvent } from "./EventFeed";
import { Statement } from "./Statement";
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
      push("db_diff", data.changes.length + " database row " + (data.changes.length === 1 ? "change" : "changes") + " observed");
    });

    es.addEventListener("checker_row", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data);
      push("witness.check", data.action + " #" + data.target_id + " -> " + data.verdict);
    });

    es.addEventListener("run_completed", (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as RunResult;
      setActiveRun(data);
      saveRunLocally(data);
      push(
        "done",
        data.stats.mismatches + (data.stats.mismatches === 1 ? " mismatch" : " mismatches") + " across " + data.stats.total_rows + (data.stats.total_rows === 1 ? " record" : " records"),
      );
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

  const seg = (active: boolean) =>
    "min-h-[44px] flex-1 rounded-[var(--radius-sm)] border px-3 py-2 text-[0.9rem] font-medium " +
    (active
      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] shadow-[inset_0_-3px_0_var(--accent)]"
      : "border-[var(--line-strong)] bg-[var(--sheet)] text-[var(--text)] hover:bg-[var(--sheet-alt)]");

  return (
    <div className="flex flex-col gap-6">
      {activeRun ? (
        <Statement run={activeRun} headingLevel="h1" />
      ) : (
        <section className="sheet px-5 py-6 sm:px-8">
          <h1 className="m-0 max-w-[22ch] text-[2.15rem] leading-[1.06] sm:text-[3rem]">
            Three accounts of one agent run
          </h1>
          <p className="mt-3 mb-0 max-w-[62ch] text-[var(--text-muted)]">
            Run a scenario below to compare what the agent said, what its tools returned, and what the database changed.
          </p>
        </section>
      )}

      <section aria-labelledby="controls-heading" className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--sheet)] px-5 py-4 sm:px-6">
        <h2 id="controls-heading" className="sr-only">Run a scenario</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
          <div className="md:col-span-4">
            <label htmlFor="scenario-select" className="block text-[0.9rem] font-semibold text-[var(--text)]">Scenario</label>
            <select
              id="scenario-select"
              name="scenario"
              value={scenarioId}
              onChange={(e) => setScenarioId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--sheet)] px-3 py-2 text-[0.95rem] text-[var(--text)]"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <span id="checker-label" className="block text-[0.9rem] font-semibold text-[var(--text)]">Checker</span>
            <div className="mt-1.5 flex gap-2" role="group" aria-labelledby="checker-label">
              {(["v1", "v2"] as const).map((ver) => (
                <button key={ver} type="button" onClick={() => setChecker(ver)} aria-pressed={checker === ver} className={seg(checker === ver)}>
                  {ver === "v1" ? "v1, tool only" : "v2, database"}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3">
            <span id="mode-label" className="block text-[0.9rem] font-semibold text-[var(--text)]">Mode</span>
            <div className="mt-1.5 flex gap-2" role="group" aria-labelledby="mode-label">
              <button type="button" onClick={() => setMode("replay")} aria-pressed={mode === "replay"} className={seg(mode === "replay")}>
                Replay
              </button>
              <button type="button" onClick={() => setMode("live")} aria-pressed={mode === "live"} className={seg(mode === "live")}>
                Live model
              </button>
            </div>
          </div>

          <div className="md:col-span-2 md:pt-[1.85rem]">
            <button
              type="button"
              onClick={startRun}
              disabled={running}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-[0.95rem] font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {running ? <RotateCcw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              <span>{running ? "Running…" : "Run agent"}</span>
            </button>
          </div>
        </div>

        <p className="mt-3 mb-0 text-[0.875rem] text-[var(--text-muted)]">
          {selectedScenario ? selectedScenario.summary + " " : ""}
          {mode === "replay"
            ? "Replay plays back a saved run and needs no API key."
            : liveReady
              ? "Live mode calls the model and is rate-limited to protect the free quota."
              : "No live model key is configured on this server, so use replay."}
        </p>

        {error && (
          <div role="alert" className="mt-3 rounded-[var(--radius-sm)] border border-[var(--danger)] bg-[var(--danger-bg)] p-3 text-[0.9rem] text-[var(--danger)]">
            {error}
          </div>
        )}
      </section>

      <div aria-live="polite" className="contents">
        <EventFeed events={events} running={running} />
      </div>

      {activeRun && (
        <section aria-labelledby="ledger-heading" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id="ledger-heading" className="m-0 text-[1.6rem] leading-tight">Every claim in this run</h2>
            <p className="m-0 text-[0.9rem] text-[var(--text-muted)] tabular-nums">
              {activeRun.release}, {activeRun.duration_ms.toLocaleString("en-US")} ms,{" "}
              {(activeRun.input_tokens + activeRun.output_tokens).toLocaleString("en-US")} tokens
            </p>
          </div>

          {activeRun.source === "test_fixture" && (
            <p className="m-0 text-[0.9rem] text-[var(--text-muted)]">
              <strong className="text-[var(--text)]">Local test fixture.</strong> Produced by a stubbed model against a real in-memory SQLite database, not a live model run.
            </p>
          )}

          <WitnessTable run={activeRun} />

          <details className="disclose rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--sheet)] px-5 py-1">
            <summary className="flex min-h-[44px] items-center gap-2 text-[0.95rem] font-semibold">
              <ChevronRight className="chev h-4 w-4" aria-hidden="true" />
              Agent’s final report and run details
            </summary>
            <div className="pb-4">
              <blockquote className="m-0 max-w-[70ch] font-[family-name:var(--font-display)] text-[1.1rem] leading-relaxed text-[var(--text)]">
                “{activeRun.summary}”
              </blockquote>
              <dl className="mt-4 mb-0 grid grid-cols-2 gap-x-6 gap-y-3 text-[0.9rem] sm:grid-cols-4">
                <div>
                  <dt className="text-[var(--text-muted)]">Run</dt>
                  <dd className="data m-0 break-all">{activeRun.run_id}</dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Model</dt>
                  <dd className="data m-0 break-words">{activeRun.model}</dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Tool calls</dt>
                  <dd className="m-0 tabular-nums">{activeRun.tool_calls.length}</dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Database changes</dt>
                  <dd className="m-0 tabular-nums">{activeRun.db_changes.length}</dd>
                </div>
              </dl>
              <Link
                href={"/runs/" + encodeURIComponent(activeRun.run_id)}
                className="mt-3 inline-flex min-h-[44px] items-center text-[0.9rem] font-medium text-[var(--accent)] underline"
              >
                Open this run’s permanent link
              </Link>
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
