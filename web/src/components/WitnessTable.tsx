import type { WitnessRow } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

export function WitnessTable({ rows }: { rows: WitnessRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
        No witness records for this run yet. Start a run above to inspect claims against tool output and database changes.
      </div>
    );
  }
  return (
    <div>
      <div className="hidden overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] bg-[var(--surface-alt)] text-[var(--text)]">
              <th scope="col" className="px-4 py-3 font-semibold">Agent said</th>
              <th scope="col" className="px-4 py-3 font-semibold">Tool returned</th>
              <th scope="col" className="px-4 py-3 font-semibold">Database shows</th>
              <th scope="col" className="w-44 px-4 py-3 font-semibold">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const mismatch = row.verdict !== "backed";
              return (
                <tr key={row.id} className="border-b border-[var(--line)] last:border-b-0 align-top">
                  <td className="px-4 py-3.5">
                    <div className="font-mono text-xs text-[var(--text-muted)]">{row.action} #{row.target_id}</div>
                    <div className="mt-1 text-[var(--text)]">{row.agent_said}</div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs leading-relaxed text-[var(--text)]">{row.tool_returned}</td>
                  <td className="px-4 py-3.5">
                    <div className={mismatch ? "proof-mark p-2.5" : ""}>
                      <div className="font-mono text-xs leading-relaxed">{row.db_shows}</div>
                      {mismatch && (
                        <div className="mt-1.5 text-xs font-medium">Mismatch flagged: {row.reason}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge verdict={row.verdict} />
                    {!mismatch && (
                      <p className="mt-1.5 mb-0 text-xs text-[var(--text-muted)]">{row.reason}</p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-4 md:hidden">
        {rows.map((row) => {
          const mismatch = row.verdict !== "backed";
          return (
            <article key={row.id} className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-[var(--text-muted)]">{row.action} #{row.target_id}</span>
                <StatusBadge verdict={row.verdict} />
              </div>
              <dl className="mt-3 flex flex-col gap-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-[var(--text-muted)]">Agent said</dt>
                  <dd className="m-0 mt-0.5 text-[var(--text)]">{row.agent_said}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[var(--text-muted)]">Tool returned</dt>
                  <dd className="m-0 mt-0.5 break-words font-mono text-xs text-[var(--text)]">{row.tool_returned}</dd>
                </div>
                <div className={mismatch ? "proof-mark p-2.5" : ""}>
                  <dt className="text-xs font-semibold">Database shows</dt>
                  <dd className="m-0 mt-0.5 break-words font-mono text-xs">{row.db_shows}</dd>
                  {mismatch && <p className="mt-1.5 mb-0 text-xs font-medium">{row.reason}</p>}
                </div>
              </dl>
            </article>
          );
        })}
      </div>
    </div>
  );
}
