import { RunConsole } from "@/components/RunConsole";
import { fetchHealth, fetchSamples, fetchScenarios } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [scenarios, samples, health] = await Promise.all([
    fetchScenarios(),
    fetchSamples(),
    fetchHealth(),
  ]);
  const initialRun = samples.find((r) => r.scenario_id === "stale-invoices" && r.checker_version === "v2") || samples[0] || null;

  return <RunConsole scenarios={scenarios} initialRun={initialRun} health={health} />;
}
