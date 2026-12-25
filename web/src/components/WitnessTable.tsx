import { StatusBadge } from "./StatusBadge";
import { TraceLink } from "./TraceLink";
import { actionLabel } from "@/lib/verdict";
import type { RunResult, WitnessRow } from "@/lib/types";

function DbCell({ row }: { row: WitnessRow }) {
  const mismatch = row.verdict !== "backed";
  if (!mismatch) {
    return <div className="data text-[0.875rem] leading-relaxed break-words text-[var(--text)]">{row.db_shows}</div>;
  }
  return (
    <div className="correction">
      <div className="data text-[0.875rem] leading-relaxed break-words text-[var(--text)]">{row.db_shows}</div>
      <div className="mt-1.5 text-[0.875rem] leading-snug font-medium text-[var(--text)]">{row.reason}</div>
    </div>
  );
}

export function WitnessTable({ run }: { run: RunResult }) {
  const rows = run.witnesses;
  if (rows.length === 0) {
    return (
      <div className="sheet p-6 text-[0.95rem] text-[var(--text-muted)]">
        No claims were recorded for this run. Start a run from the console to compare claims with tool output and database changes.
      </div>
    );
  }
  return (
    <div>
      <div className="sheet hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-[0.95rem]">
          <caption className="sr-only">
            Claims from {run.scenario_title}, checked by checker {run.checker_version}
          </caption>
          <thead>
            <tr className="border-b-2 border-[var(--rule)] text-[var(--text)]">
              <th scope="col" className="w-[27%] px-4 py-3 font-semibold">Agent said</th>
              <th scope="col" className="w-[26%] border-l border-[var(--line)] px-4 py-3 font-semibold">Tool returned</th>
              <th scope="col" className="w-[29%] border-l border-[var(--line)] px-4 py-3 font-semibold">Database shows</th>
              <th scope="col" className="w-[18%] border-l border-[var(--line)] px-4 py-3 font-semibold">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const mismatch = row.verdict !== "backed";
              return (
                <tr key={row.id} className="border-b border-[var(--line)] align-top last:border-b-0">
                  <td className="px-4 py-4">
                    <div className="text-[0.85rem] font-medium text-[var(--text-muted)]">{actionLabel(row)}</div>
                    <div className="mt-1 leading-snug text-[var(--text)]">{row.agent_said}</div>
                  </td>
                  <td className="data border-l border-[var(--line)] px-4 py-4 text-[0.875rem] leading-relaxed break-words text-[var(--text)]">
                    {row.tool_returned}
                  </td>
                  <td className="border-l border-[var(--line)] px-4 py-4">
                    <DbCell row={row} />
                  </td>
                  <td className="border-l border-[var(--line)] px-4 py-4">
                    <StatusBadge verdict={row.verdict} />
                    {!mismatch && (
                      <p className="mt-1.5 mb-0 text-[0.85rem] leading-snug text-[var(--text-muted)]">{row.reason}</p>
                    )}
                    <div className="mt-1">
                      <TraceLink url={run.trace_url} traceId={null} label="See in trace" />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ol className="m-0 flex list-none flex-col gap-3 p-0 md:hidden">
        {rows.map((row) => {
          const mismatch = row.verdict !== "backed";
          return (
            <li key={row.id} className="sheet px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.9rem] font-semibold text-[var(--text)]">{actionLabel(row)}</span>
                <StatusBadge verdict={row.verdict} />
              </div>
              <dl className="mt-3 mb-0 flex flex-col text-[0.95rem]">
                <div className="py-2">
                  <dt className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Agent said</dt>
                  <dd className="m-0 mt-0.5 leading-snug text-[var(--text)]">{row.agent_said}</dd>
                </div>
                <div className="border-t border-[var(--line)] py-2">
                  <dt className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Tool returned</dt>
                  <dd className="data m-0 mt-0.5 text-[0.875rem] leading-relaxed break-words text-[var(--text)]">{row.tool_returned}</dd>
                </div>
                <div className="border-t border-[var(--line)] pt-2">
                  <dt className="text-[0.85rem] font-semibold text-[var(--text-muted)]">Database shows</dt>
                  <dd className="m-0 mt-1">
                    <DbCell row={row} />
                  </dd>
                </div>
              </dl>
              {!mismatch && (
                <p className="mt-2 mb-0 text-[0.85rem] leading-snug text-[var(--text-muted)]">{row.reason}</p>
              )}
              <TraceLink url={run.trace_url} traceId={null} label="See this verdict in the Sentry trace" />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
