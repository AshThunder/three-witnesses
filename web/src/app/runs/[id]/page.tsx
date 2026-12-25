import { notFound } from "next/navigation";
import { RunDetail } from "@/components/RunDetail";
import { fetchRun } from "@/lib/api";
import { findHeldoutRun } from "@/lib/heldout";

export const dynamic = "force-dynamic";

export default async function RunDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const heldout = findHeldoutRun(id);
  const run = heldout ?? (await fetchRun(id));
  // A live run may sit in another serverless instance's memory. The not-found
  // page checks this browser for the copy saved when the run finished.
  if (!run) notFound();

  return <RunDetail run={run} heldout={heldout ?? null} />;
}
