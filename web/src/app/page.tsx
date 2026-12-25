import { RunConsole } from "@/components/RunConsole";
import { fetchHealth, fetchSamples, fetchScenarios } from "@/lib/api";
import { APP_TAGLINE } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [scenarios, samples, health] = await Promise.all([
    fetchScenarios(),
    fetchSamples(),
    fetchHealth(),
  ]);
  const initialRun = samples.find((r) => r.scenario_id === "stale-invoices" && r.checker_version === "v2") || samples[0] || null;

  return (
    <div className="flex flex-col gap-8">
      <section className="max-w-[72ch]">
        <h1 className="m-0 text-4xl font-semibold leading-tight sm:text-5xl">
          Three accounts of one agent run
        </h1>
        <p className="mt-3 mb-0 text-base text-[var(--text-muted)]">
          {APP_TAGLINE} Every step is captured in one Sentry trace: model output, tool spans, SQLAlchemy database queries, and a manual checker span.
        </p>
      </section>
      <RunConsole scenarios={scenarios} initialRun={initialRun} health={health} />
    </div>
  );
}
