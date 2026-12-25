import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { WitnessTable } from "@/components/WitnessTable";
import { fetchRun } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function RunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const run = await fetchRun(id);
  if (!run) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to run console</span>
        </Link>
      </div>

      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[68ch]">
          <h1 className="m-0 text-3xl font-semibold sm:text-4xl">{run.scenario_title}</h1>
          <p className="mt-2 mb-0 text-sm text-[var(--text-muted)]">{run.summary}</p>
        </div>
        {run.trace_url && (
          <a
            href={run.trace_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[var(--accent-hover)]"
          >
            <span>Open Sentry trace</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </section>

      {run.source === "test_fixture" && (
        <p className="m-0 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-alt)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
          <strong className="text-[var(--text)]">Local test fixture:</strong> {run.fixture_note || "Stubbed model run against real SQLite, not a live LLM run."}
        </p>
      )}

      <dl className="m-0 grid grid-cols-2 gap-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm tabular-nums sm:grid-cols-5">
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Run ID</dt>
          <dd className="m-0 mt-0.5 break-all font-mono text-xs">{run.run_id}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Release</dt>
          <dd className="m-0 mt-0.5 font-mono text-xs">{run.release}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Model</dt>
          <dd className="m-0 mt-0.5 break-words font-mono text-xs">{run.model}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Duration</dt>
          <dd className="m-0 mt-0.5 font-mono text-xs">{run.duration_ms} ms</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Mismatches</dt>
          <dd className="m-0 mt-0.5 font-mono text-xs font-semibold">{run.stats.mismatches} of {run.stats.total_rows}</dd>
        </div>
      </dl>

      <WitnessTable rows={run.witnesses} />
    </div>
  );
}
