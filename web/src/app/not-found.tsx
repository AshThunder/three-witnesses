import Link from "next/link";

export default function NotFound() {
  return (
    <div className="sheet flex max-w-[64ch] flex-col gap-4 px-5 py-7 sm:px-8">
      <h1 className="m-0 text-[2.15rem] leading-[1.06]">This run record was not found</h1>
      <p className="m-0 text-[1rem] text-[var(--text-muted)]">
        That run ID is not in memory or in the saved evidence. Runs made on the live server are not kept, so start a fresh replay from the console.
      </p>
      <div>
        <Link href="/" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-[0.95rem] font-semibold text-white no-underline hover:bg-[var(--accent-hover)]">
          Return to the run console
        </Link>
      </div>
    </div>
  );
}
