import Link from "next/link";
import { fetchBeforeAfter } from "@/lib/api";

export const dynamic = "force-dynamic";

function sourceTag(source?: string): string {
  return source === "real_run" ? "live model run" : "local fixture";
}

export default async function BeforeAfterPage() {
  const rawPairs = await fetchBeforeAfter();
  const order = ["stale-invoices", "phantom-refund", "draft-cleanup"];
  const pairs = [...rawPairs].sort(
    (a, b) =>
      (order.indexOf(a.scenario_id) === -1 ? 99 : order.indexOf(a.scenario_id)) -
      (order.indexOf(b.scenario_id) === -1 ? 99 : order.indexOf(b.scenario_id))
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="max-w-[70ch]">
        <h1 className="m-0 text-3xl font-semibold sm:text-4xl">Checker v1 versus Checker v2</h1>
        <p className="mt-2 mb-0 text-base text-[var(--text-muted)]">
          Checker v1 trusts tool return values (ok=True). Checker v2 compares each claim against the actual SQLite state diff inside the same Sentry trace. Each cell states whether it came from a live model run or a local test fixture.
        </p>
      </section>

      {pairs.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
          No recorded runs yet. Run a scenario from the <Link href="/" className="text-[var(--text)] underline">run console</Link>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)]">
          <table className="w-full border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--surface-alt)]">
                <th scope="col" className="px-4 py-3 font-semibold">Scenario</th>
                <th scope="col" className="px-4 py-3 font-semibold">v1 mismatches (tool only)</th>
                <th scope="col" className="px-4 py-3 font-semibold">v2 mismatches (DB diff)</th>
                <th scope="col" className="px-4 py-3 font-semibold">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {pairs.map((pair) => (
                <tr key={pair.scenario_id} className="border-b border-[var(--line)] last:border-b-0">
                  <td className="px-4 py-3.5 font-medium text-[var(--text)]">{pair.scenario_title}</td>
                  <td className="px-4 py-3.5">
                    <div className="font-mono text-xs">{pair.v1 ? pair.v1.stats.mismatches + " of " + pair.v1.stats.total_rows : "—"}</div>
                    {pair.v1 && <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{sourceTag(pair.v1.source)}</div>}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-mono text-xs font-semibold">{pair.v2 ? pair.v2.stats.mismatches + " of " + pair.v2.stats.total_rows : "—"}</div>
                    {pair.v2 && <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{sourceTag(pair.v2.source)}</div>}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-3 text-xs">
                      {pair.v1 && (
                        <Link href={"/runs/" + encodeURIComponent(pair.v1.run_id)} className="text-[var(--text)] underline underline-offset-4">
                          Open v1
                        </Link>
                      )}
                      {pair.v2 && (
                        <Link href={"/runs/" + encodeURIComponent(pair.v2.run_id)} className="text-[var(--text)] underline underline-offset-4">
                          Open v2
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
