import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex max-w-[60ch] flex-col gap-4 py-8">
      <h1 className="m-0 text-3xl font-semibold">Run record not found</h1>
      <p className="m-0 text-sm text-[var(--text-muted)]">
        That run ID is not in memory or in the saved evidence folder. Live serverless runs are ephemeral, so start a fresh replay from the console.
      </p>
      <div>
        <Link href="/" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[var(--accent-hover)]">
          Return to run console
        </Link>
      </div>
    </div>
  );
}
