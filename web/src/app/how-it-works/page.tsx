import Link from "next/link";

export default function HowItWorksPage() {
  return (
    <div className="flex max-w-[70ch] flex-col gap-6">
      <h1 className="m-0 text-3xl font-semibold sm:text-4xl">How the three witnesses work</h1>
      <p className="m-0 text-base text-[var(--text-muted)]">
        An agent can finish with zero errors and still be wrong about what it changed. This app puts three records of the same run inside one Sentry distributed trace so disagreements show up directly in the span waterfall.
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-xl font-semibold">Witnesses recorded per run</h2>
        <p className="m-0 text-sm text-[var(--text)]">
          <strong>Agent said:</strong> the structured list of claims in the Pydantic AI AgentReport output (captured on gen_ai.chat and gen_ai.invoke_agent spans).
        </p>
        <p className="m-0 text-sm text-[var(--text)]">
          <strong>Tool returned:</strong> the arguments and JSON return payload of each tool call (captured on gen_ai.execute_tool spans).
        </p>
        <p className="m-0 text-sm text-[var(--text)]">
          <strong>Database shows:</strong> actual SQLAlchemy queries against the per-run in-memory SQLite database (captured automatically as db spans) plus the before/after row diff.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-xl font-semibold">Why Checker v1 was wrong</h2>
        <p className="m-0 text-sm text-[var(--text)]">
          Checker v1 only checked whether a matching tool span returned ok=True. On locked order #103, the cancel tool ran an UPDATE that matched zero rows and still returned ok=True. Checker v2 checks the database state diff, emits a manual witness.check span with witness.verdict=contradicted, and also flags database mutations the agent never mentioned.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-xl font-semibold">Credits and licenses</h2>
        <p className="m-0 text-sm text-[var(--text-muted)]">
          Fonts: Newsreader, Public Sans, and IBM Plex Mono (SIL Open Font License 1.1, self-hosted via next/font). Icons: Lucide (ISC License). Tracing: Sentry Python SDK 3.x and Sentry Next.js SDK 11.x.
        </p>
      </section>

      <div>
        <Link href="/" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[var(--accent-hover)]">
          Open run console
        </Link>
      </div>
    </div>
  );
}
