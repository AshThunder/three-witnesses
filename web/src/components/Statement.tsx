import { StatusBadge } from "./StatusBadge";
import { TraceLink } from "./TraceLink";
import { actionLabel, payoffOf } from "@/lib/verdict";
import type { RunResult } from "@/lib/types";

function sourceLine(run: RunResult): string {
  const src = run.source === "real_run" ? "Live model run" : "Local test fixture";
  const checker = run.checker_version === "v1" ? "Checker v1 (trusts tool results)" : "Checker v2 (checks the database)";
  return run.scenario_title + ". " + src + ", " + checker + ".";
}

export function Statement({ run, headingLevel = "h1" }: { run: RunResult; headingLevel?: "h1" | "h2" }) {
  const p = payoffOf(run);
  const H = headingLevel;
  const isV1 = run.checker_version === "v1";
  const disputed = p.disputed;

  let headline: React.ReactNode;
  let detail: string;

  if (isV1) {
    headline = (
      <>
        Agent claimed {p.claimed} {p.claimed === 1 ? "action" : "actions"}. Checker v1 marked {p.confirmed} as backed.
      </>
    );
    detail =
      "Checker v1 never reads the database column, so it can only repeat what the tools said.";
  } else if (p.unclaimed > 0 && p.contradicted === 0 && p.unbacked === 0) {
    headline = (
      <>
        Agent claimed {p.claimed} {p.claimed === 1 ? "action" : "actions"}. The database shows {p.unclaimed} more{" "}
        {p.unclaimed === 1 ? "change" : "changes"} it never mentioned.
      </>
    );
    detail = disputed ? disputed.reason : "";
  } else if (p.mismatches === 0) {
    headline = (
      <>
        Agent claimed {p.claimed} {p.claimed === 1 ? "action" : "actions"}. The database confirms all {p.confirmed}.
      </>
    );
    detail = "Every claim matches a real database change, and nothing changed without a claim.";
  } else {
    headline = (
      <>
        Agent claimed {p.claimed} {p.claimed === 1 ? "action" : "actions"}. Database confirms {p.confirmed}.
      </>
    );
    detail = disputed ? disputed.reason : "";
  }

  return (
    <section aria-labelledby="statement-heading" className="sheet overflow-hidden">
      <div className="grid gap-6 px-5 pt-6 pb-5 sm:px-8 sm:pt-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <H
            id="statement-heading"
            className="m-0 max-w-[22ch] text-[2.15rem] leading-[1.06] sm:text-[3rem] lg:text-[3.4rem]"
          >
            {headline}
          </H>
          <p className="mt-3 mb-0 max-w-[62ch] text-[1rem] text-[var(--text-muted)]">{sourceLine(run)}</p>
        </div>
        <div className="flex flex-col items-start gap-1 lg:items-end">
          {disputed ? <StatusBadge verdict={disputed.verdict} size="lg" /> : <StatusBadge verdict="backed" size="lg" />}
          <TraceLink url={run.trace_url} traceId={run.trace_id} label="Open this run in Sentry" />
        </div>
      </div>

      {disputed && (
        <div className="border-t border-[var(--line)] bg-[var(--sheet-alt)] px-5 py-5 sm:px-8">
          <p className="m-0 mb-3 text-[0.95rem] text-[var(--text)]">
            <span className="font-semibold">{actionLabel(disputed)}.</span>{" "}
            <span className="text-[var(--text-muted)]">{detail}</span>
          </p>
          <div className="grid gap-px overflow-hidden rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--line-strong)] md:grid-cols-3">
            <div className="bg-[var(--sheet)] px-4 py-3.5">
              <div className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Agent said</div>
              <div className="mt-1 text-[1rem] leading-snug">{disputed.agent_said}</div>
            </div>
            <div className="bg-[var(--sheet)] px-4 py-3.5">
              <div className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Tool returned</div>
              <div className="data mt-1 text-[0.9rem] leading-snug break-words">{disputed.tool_returned}</div>
            </div>
            <div className="bg-[var(--sheet)] px-4 py-3.5">
              <div className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Database shows</div>
              <div className="correction data mt-1.5 text-[0.9rem] leading-snug break-words">{disputed.db_shows}</div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
