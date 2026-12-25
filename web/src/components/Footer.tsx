import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--line)] bg-[var(--sheet)]">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-2 px-4 py-7 text-[0.9rem] text-[var(--text-muted)] sm:flex-row sm:items-baseline sm:justify-between sm:px-6">
        <p className="m-0">
          {APP_NAME}, built for the DEV x Sentry Agent Tracing Challenge.
        </p>
        <p className="m-0">
          Type: Literata, IBM Plex Sans, IBM Plex Mono (SIL OFL). Icons: Lucide (ISC).{" "}
          <Link href="/how-it-works#credits" className="text-[var(--text)] underline">
            Credits
          </Link>
        </p>
      </div>
    </footer>
  );
}
