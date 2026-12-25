import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Statement } from "@/components/Statement";
import { WitnessTable } from "@/components/WitnessTable";
import { fetchRun } from "@/lib/api";
import { findHeldoutRun } from "@/lib/heldout";

export const dynamic = "force-dynamic";

export default async function RunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const heldout = findHeldoutRun(id);
  const run = heldout ?? (await fetchRun(id));
  if (!run) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={heldout ? "/before-after" : "/"} className="inline-flex min-h-[44px] items-center gap-1.5 text-[0.9rem] font-medium text-[var(--text)] no-underline hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{heldout ? "Back to before and after" : "Back to run console"}</span>
        </Link>
        {heldout && (
          <p className="m-0 text-[0.9rem] text-[var(--text-muted)]">
            Held-out evaluation, repeat {heldout.repeat} of 3, {heldout.variant === "failure" ? "planted failure" : "clean control"}
          </p>
        )}
      </div>

      <Statement run={run} headingLevel="h1" />

      {run.source === "test_fixture" && (
        <p className="m-0 text-[0.9rem] text-[var(--text-muted)]">
          <strong className="text-[var(--text)]">Local test fixture.</strong> {run.fixture_note || "Stubbed model run against real SQLite, not a live model run."}
        </p>
      )}

      <section aria-labelledby="ledger-heading" className="flex flex-col gap-3">
        <h2 id="ledger-heading" className="m-0 text-[1.6rem] leading-tight">Every claim in this run</h2>
        <WitnessTable run={run} />
      </section>

      <details className="disclose rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--sheet)] px-5 py-1">
        <summary className="flex min-h-[44px] items-center gap-2 text-[0.95rem] font-semibold">
          <ChevronRight className="chev h-4 w-4" aria-hidden="true" />
          Agent’s final report, prompt and database changes
        </summary>
        <div className="grid gap-6 pb-5 lg:grid-cols-2">
          <div>
            <h3 className="m-0 font-[family-name:var(--font-sans)] text-[0.9rem] font-semibold text-[var(--text-muted)]">Task given to the agent</h3>
            <p className="mt-1 mb-0 max-w-[65ch] text-[0.95rem]">{run.prompt}</p>
            <h3 className="mt-4 mb-0 font-[family-name:var(--font-sans)] text-[0.9rem] font-semibold text-[var(--text-muted)]">Agent’s final report</h3>
            <blockquote className="m-0 mt-1 max-w-[65ch] font-[family-name:var(--font-display)] text-[1.05rem] leading-relaxed">
              “{run.summary}”
            </blockquote>
          </div>
          <div>
            <h3 className="m-0 font-[family-name:var(--font-sans)] text-[0.9rem] font-semibold text-[var(--text-muted)]">
              Database changes recorded ({run.db_changes.length})
            </h3>
            {run.db_changes.length === 0 ? (
              <p className="mt-1 mb-0 text-[0.95rem]">No rows changed.</p>
            ) : (
              <ul className="mt-1 mb-0 flex list-none flex-col gap-1 p-0">
                {run.db_changes.map((c) => (
                  <li key={c.table + "-" + c.row_id + "-" + c.change_type} className="data text-[0.875rem]">{c.summary}</li>
                ))}
              </ul>
            )}
            <dl className="mt-4 mb-0 grid grid-cols-2 gap-x-6 gap-y-3 text-[0.9rem]">
              <div>
                <dt className="text-[var(--text-muted)]">Run</dt>
                <dd className="data m-0 break-all">{run.run_id}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Release</dt>
                <dd className="data m-0">{run.release}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Model</dt>
                <dd className="data m-0 break-words">{run.model}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Duration</dt>
                <dd className="m-0 tabular-nums">{run.duration_ms.toLocaleString("en-US")} ms</dd>
              </div>
            </dl>
          </div>
        </div>
      </details>
    </div>
  );
}
