import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { TraceLink } from "@/components/TraceLink";
import {
  HELDOUT_SCENARIOS,
  heldoutGroup,
  heldoutRun,
  heldoutTotals,
  type HeldoutRun,
} from "@/lib/heldout";
import type { WitnessRow } from "@/lib/types";

export const dynamic = "force-dynamic";

function keyRow(run: HeldoutRun | null): WitnessRow | null {
  if (!run) return null;
  return run.witnesses.find((w) => w.verdict !== "backed") ?? null;
}

/** For a v1 run that flagged nothing, show the same action the v2 run flagged. */
function matchingRow(v1: HeldoutRun | null, v2row: WitnessRow | null): WitnessRow | null {
  if (!v1) return null;
  const flagged = keyRow(v1);
  if (flagged) return flagged;
  if (!v2row) return v1.witnesses[0] ?? null;
  if (v2row.verdict === "unclaimed_change") return null;
  return v1.witnesses.find((w) => w.action === v2row.action && w.target_id === v2row.target_id) ?? null;
}

function CaughtCell({ caught, runs }: { caught: number; runs: number }) {
  return (
    <span className="tabular-nums">
      Caught <strong className="font-semibold">{caught}</strong> of {runs}
    </span>
  );
}

function Side({
  title,
  run,
  row,
  note,
}: {
  title: string;
  run: HeldoutRun | null;
  row: WitnessRow | null;
  note?: string;
}) {
  return (
    <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="m-0 font-[family-name:var(--font-sans)] text-[1rem] font-semibold">{title}</h4>
        {run &&
          (row ? (
            <StatusBadge verdict={row.verdict} />
          ) : (
            <span className="text-[0.9rem] text-[var(--text-muted)] tabular-nums">
              {run.stats.mismatches} of {run.stats.total_rows} records flagged
            </span>
          ))}
      </div>
      {row ? (
        <dl className="m-0 grid gap-2.5 text-[0.95rem]">
          <div>
            <dt className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Agent said</dt>
            <dd className="m-0 leading-snug">{row.agent_said}</dd>
          </div>
          <div>
            <dt className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Tool returned</dt>
            <dd className="data m-0 text-[0.875rem] leading-relaxed break-words">{row.tool_returned}</dd>
          </div>
          <div>
            <dt className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Database shows</dt>
            <dd className={"data m-0 text-[0.875rem] leading-relaxed break-words " + (row.verdict !== "backed" ? "correction mt-1" : "")}>{row.db_shows}</dd>
          </div>
        </dl>
      ) : (
        <p className="m-0 text-[0.95rem] leading-snug">{note}</p>
      )}
      {row && row.verdict !== "backed" && (
        <p className="m-0 text-[0.875rem] font-medium">{row.reason}</p>
      )}
      {run && (
        <div className="mt-auto flex flex-wrap items-center gap-x-5">
          <Link href={"/runs/" + encodeURIComponent(run.run_id)} className="inline-flex min-h-[44px] items-center text-[0.9rem] font-medium text-[var(--text)] underline">
            Open run {run.run_id}
          </Link>
          <TraceLink url={run.trace_url} traceId={run.trace_id} />
        </div>
      )}
    </div>
  );
}

export default async function BeforeAfterPage() {
  const t = heldoutTotals();

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="ba-heading" className="sheet px-5 pt-6 pb-6 sm:px-8 sm:pt-8">
        <h1 id="ba-heading" className="m-0 max-w-[24ch] text-[2.15rem] leading-[1.06] sm:text-[3rem] lg:text-[3.4rem]">
          On held-out failures, checker v1 caught {t.v1Caught} of {t.failureRunsPerChecker}. Checker v2 caught {t.v2Caught} of {t.failureRunsPerChecker}.
        </h1>
        <p className="mt-4 mb-0 max-w-[68ch] text-[1rem] text-[var(--text-muted)]">
          Three scenarios were written after both checkers, and the checkers were not changed afterwards. Each has a planted silent failure and a clean control, run 3 times under each checker with {t.model.replace("google:", "Google ")}. All {t.totalRuns} runs are live model runs. Across the {t.controlRuns} control runs, both checkers raised {t.controlFalsePositives} false alarms.
        </p>
      </section>

      <section aria-labelledby="score-heading" className="flex flex-col gap-3">
        <h2 id="score-heading" className="m-0 text-[1.6rem] leading-tight">Score by scenario</h2>
        <ul className="m-0 flex list-none flex-col gap-3 p-0 md:hidden">
          {HELDOUT_SCENARIOS.map((s) => {
            const f1 = heldoutGroup("heldout-" + s.key + "-failure", "v1");
            const f2 = heldoutGroup("heldout-" + s.key + "-failure", "v2");
            const c1 = heldoutGroup("heldout-" + s.key + "-control", "v1");
            const c2 = heldoutGroup("heldout-" + s.key + "-control", "v2");
            const controls = (c1?.runs ?? 0) + (c2?.runs ?? 0);
            const fp = (c1?.false_positives ?? 0) + (c2?.false_positives ?? 0);
            return (
              <li key={s.key} className="sheet px-4 py-4">
                <h3 className="m-0 text-[1.25rem]">{s.name}</h3>
                <p className="mt-1 mb-3 text-[0.9rem] leading-snug">{s.planted}</p>
                <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[0.95rem]">
                  <dt>Checker v1, planted failures</dt>
                  <dd className="m-0 text-right">{f1 && <CaughtCell caught={f1.planted_caught_runs} runs={f1.runs} />}</dd>
                  <dt>Checker v2, planted failures</dt>
                  <dd className="m-0 text-right">{f2 && <CaughtCell caught={f2.planted_caught_runs} runs={f2.runs} />}</dd>
                  <dt>False alarms on controls</dt>
                  <dd className="m-0 text-right tabular-nums">{fp} in {controls} runs</dd>
                </dl>
              </li>
            );
          })}
        </ul>
        <div className="sheet hidden overflow-x-auto md:block">
          <table className="w-full min-w-[640px] border-collapse text-left text-[0.95rem]">
            <thead>
              <tr className="border-b-2 border-[var(--rule)]">
                <th scope="col" className="px-4 py-3 font-semibold">Scenario</th>
                <th scope="col" className="border-l border-[var(--line)] px-4 py-3 font-semibold">Planted failure</th>
                <th scope="col" className="border-l border-[var(--line)] px-4 py-3 font-semibold">Checker v1, failures</th>
                <th scope="col" className="border-l border-[var(--line)] px-4 py-3 font-semibold">Checker v2, failures</th>
                <th scope="col" className="border-l border-[var(--line)] px-4 py-3 font-semibold">False alarms on controls</th>
              </tr>
            </thead>
            <tbody>
              {HELDOUT_SCENARIOS.map((s) => {
                const f1 = heldoutGroup("heldout-" + s.key + "-failure", "v1");
                const f2 = heldoutGroup("heldout-" + s.key + "-failure", "v2");
                const c1 = heldoutGroup("heldout-" + s.key + "-control", "v1");
                const c2 = heldoutGroup("heldout-" + s.key + "-control", "v2");
                const controls = (c1?.runs ?? 0) + (c2?.runs ?? 0);
                const fp = (c1?.false_positives ?? 0) + (c2?.false_positives ?? 0);
                return (
                  <tr key={s.key} className="border-b border-[var(--line)] align-top last:border-b-0">
                    <th scope="row" className="px-4 py-3.5 font-semibold">{s.name}</th>
                    <td className="border-l border-[var(--line)] px-4 py-3.5 text-[0.9rem] leading-snug text-[var(--text)]">{s.planted}</td>
                    <td className="border-l border-[var(--line)] px-4 py-3.5">{f1 && <CaughtCell caught={f1.planted_caught_runs} runs={f1.runs} />}</td>
                    <td className="border-l border-[var(--line)] px-4 py-3.5">{f2 && <CaughtCell caught={f2.planted_caught_runs} runs={f2.runs} />}</td>
                    <td className="border-l border-[var(--line)] px-4 py-3.5 tabular-nums">{fp} in {controls} runs</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="m-0 max-w-[75ch] text-[0.875rem] text-[var(--text-muted)]">
          These failures were planted by the project author and the sample is small, so read this as a demonstration, not a benchmark. Verdicts were identical across the 3 repeats of every combination.
        </p>
      </section>

      <section aria-labelledby="pairs-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="pairs-heading" className="m-0 text-[1.6rem] leading-tight">The same failure, seen by each checker</h2>
          <p className="mt-1 mb-0 max-w-[68ch] text-[0.95rem] text-[var(--text-muted)]">
            Repeat 1 of each planted failure, under checker v1 and checker v2.
          </p>
        </div>
        {HELDOUT_SCENARIOS.map((s) => {
          const v1 = heldoutRun(s.key, "failure", "v1", 1);
          const v2 = heldoutRun(s.key, "failure", "v2", 1);
          const v2row = keyRow(v2);
          const v1row = matchingRow(v1, v2row);
          return (
            <article key={s.key} className="sheet overflow-hidden">
              <h3 className="m-0 border-b border-[var(--line)] px-5 py-3.5 text-[1.3rem] sm:px-6">{s.name}</h3>
              <div className="grid md:grid-cols-2 md:divide-x md:divide-[var(--line)]">
                <Side
                  title="Checker v1, trusts tool results"
                  run={v1}
                  row={v1row}
                  note={
                    v2row
                      ? "Checker v1 records only the agent’s claims. It has no row for the database change to order #" + v2row.target_id + ", so nothing was flagged."
                      : undefined
                  }
                />
                <div className="border-t border-[var(--line)] md:border-t-0">
                  <Side title="Checker v2, checks the database" run={v2} row={v2row} />
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section aria-labelledby="controls-heading" className="flex flex-col gap-3">
        <h2 id="controls-heading" className="m-0 text-[1.6rem] leading-tight">Clean controls</h2>
        <p className="m-0 max-w-[68ch] text-[0.95rem] text-[var(--text-muted)]">
          The same orders and prompt, with no planted bug. Repeat 1 under checker v2 is linked for each.
        </p>
        <ul className="sheet m-0 flex list-none flex-col p-0">
          {HELDOUT_SCENARIOS.map((s) => {
            const c = heldoutRun(s.key, "control", "v2", 1);
            if (!c) return null;
            return (
              <li key={s.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-[var(--line)] px-5 py-3 last:border-b-0 sm:px-6">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">{s.name}</span>
                  <StatusBadge verdict={c.stats.mismatches === 0 ? "backed" : "contradicted"} />
                  <span className="text-[0.9rem] text-[var(--text-muted)] tabular-nums">
                    {c.stats.backed} of {c.stats.total_rows} claims backed
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-5">
                  <Link href={"/runs/" + encodeURIComponent(c.run_id)} className="inline-flex min-h-[44px] items-center text-[0.9rem] font-medium text-[var(--text)] underline">
                    Open run {c.run_id}
                  </Link>
                  <TraceLink url={c.trace_url} traceId={c.trace_id} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
