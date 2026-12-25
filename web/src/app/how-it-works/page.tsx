import Link from "next/link";
import { TraceLink } from "@/components/TraceLink";
import { heldoutRun, heldoutTotals } from "@/lib/heldout";

export const dynamic = "force-dynamic";

const WITNESSES = [
  {
    name: "Agent said",
    text: "The structured list of claims in the agent’s final report, captured on the gen_ai.invoke_agent and gen_ai.chat spans.",
  },
  {
    name: "Tool returned",
    text: "The arguments and return value of each tool call, captured on gen_ai.execute_tool spans.",
  },
  {
    name: "Database shows",
    text: "The SQLAlchemy queries against the run’s in-memory SQLite database, captured as db spans, plus the before and after row diff.",
  },
];

export default function HowItWorksPage() {
  const t = heldoutTotals();
  const refund = heldoutRun("refund-hold", "failure", "v2", 1);

  return (
    <div className="flex flex-col gap-8">
      <section className="sheet px-5 pt-6 pb-6 sm:px-8 sm:pt-8">
        <h1 className="m-0 max-w-[24ch] text-[2.15rem] leading-[1.06] sm:text-[3rem]">
          An agent can finish with no errors and still be wrong about what it changed.
        </h1>
        <p className="mt-4 mb-0 max-w-[66ch] text-[1rem] text-[var(--text-muted)]">
          This app records three accounts of the same run inside one Sentry trace, then checks each claim the agent makes against all three. When they disagree, the disagreement is visible in the trace itself.
        </p>
      </section>

      <section aria-labelledby="witnesses-heading" className="flex flex-col gap-3">
        <h2 id="witnesses-heading" className="m-0 text-[1.6rem] leading-tight">The three witnesses</h2>
        <dl className="sheet m-0 grid md:grid-cols-3 md:divide-x md:divide-[var(--line)]">
          {WITNESSES.map((w) => (
            <div key={w.name} className="border-b border-[var(--line)] px-5 py-5 last:border-b-0 md:border-b-0 sm:px-6">
              <dt className="text-[1.05rem] font-semibold">{w.name}</dt>
              <dd className="m-0 mt-1.5 text-[0.95rem] leading-relaxed text-[var(--text)]">{w.text}</dd>
            </div>
          ))}
        </dl>
        <p className="m-0 max-w-[70ch] text-[0.95rem] text-[var(--text-muted)]">
          A manual witness.check span gives each claim a verdict: backed, contradicted, unbacked, or unclaimed change, which is a database change the agent never mentioned.
        </p>
      </section>

      <section aria-labelledby="why-heading" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <h2 id="why-heading" className="m-0 text-[1.6rem] leading-tight">Why checker v1 was wrong</h2>
          <p className="mt-3 mb-0 max-w-[62ch] text-[1rem] leading-relaxed">
            Checker v1 asks one question: did a matching tool call return ok: true? Some tools return ok: true even when they changed nothing. On locked order #103, the cancel tool ran an update that matched zero rows and still reported success.
          </p>
          <p className="mt-3 mb-0 max-w-[62ch] text-[1rem] leading-relaxed">
            Checker v2 compares each claim with the database diff from the same run. It marks a claim contradicted when the tool said ok: true but the row did not change, and it adds a row for any change the agent never mentioned.
          </p>
        </div>
        <div>
          <h2 className="m-0 text-[1.6rem] leading-tight">The two checkers</h2>
          <table className="sheet mt-3 w-full border-collapse text-left text-[0.95rem]">
            <thead>
              <tr className="border-b-2 border-[var(--rule)]">
                <th scope="col" className="px-4 py-3 font-semibold">Checker</th>
                <th scope="col" className="border-l border-[var(--line)] px-4 py-3 font-semibold">Checks claims against</th>
                <th scope="col" className="border-l border-[var(--line)] px-4 py-3 font-semibold">Held-out failures caught</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--line)]">
                <th scope="row" className="px-4 py-3 font-semibold">v1</th>
                <td className="border-l border-[var(--line)] px-4 py-3">Tool return values</td>
                <td className="border-l border-[var(--line)] px-4 py-3 tabular-nums">{t.v1Caught} of {t.failureRunsPerChecker}</td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-semibold">v2</th>
                <td className="border-l border-[var(--line)] px-4 py-3">Tool return values and the database diff</td>
                <td className="border-l border-[var(--line)] px-4 py-3 tabular-nums">{t.v2Caught} of {t.failureRunsPerChecker}</td>
              </tr>
            </tbody>
          </table>
          {refund && (
            <div className="mt-2">
              <TraceLink url={refund.trace_url} traceId={refund.trace_id} label="See v2 catch a silent refund no-op in Sentry" />
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="credits" className="flex flex-col gap-2">
        <h2 id="credits" className="m-0 text-[1.6rem] leading-tight">Credits and licenses</h2>
        <p className="m-0 max-w-[70ch] text-[0.95rem] text-[var(--text-muted)]">
          Fonts: Literata (TypeTogether), IBM Plex Sans and IBM Plex Mono (IBM), all under the SIL Open Font License 1.1 and self-hosted through next/font. Icons: Lucide (ISC License). Tracing: Sentry Python SDK and Sentry Next.js SDK (MIT). Agent framework: Pydantic AI (MIT).
        </p>
      </section>

      <div>
        <Link href="/" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-[0.95rem] font-semibold text-white no-underline hover:bg-[var(--accent-hover)]">
          Open the run console
        </Link>
      </div>
    </div>
  );
}
