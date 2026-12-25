import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export function Footer() {
  return (
    <footer className="mt-16 bg-[var(--surface)] border-t border-[var(--line)]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-8 text-sm text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="m-0">
          {APP_NAME} — built for the DEV x Sentry Agent Tracing Challenge.
        </p>
        <p className="m-0">
          Type: Newsreader, Public Sans, IBM Plex Mono (SIL OFL). Icons: Lucide (ISC).{" "}
          <Link href="/how-it-works" className="text-[var(--text)] underline underline-offset-4">
            Architecture and credits
          </Link>
        </p>
      </div>
    </footer>
  );
}
