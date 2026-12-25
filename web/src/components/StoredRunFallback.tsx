"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RunDetail } from "@/components/RunDetail";
import { loadRunLocally } from "@/lib/run-store";
import type { RunResult } from "@/lib/types";

/**
 * Not-found view. On Vercel each serverless instance keeps finished live runs
 * in its own memory, so a run page can 404 when the request lands on another
 * instance. If this browser watched that run finish, the copy saved from the
 * stream's final payload is rendered instead; otherwise the usual message.
 */
export function StoredRunFallback() {
  const [state, setState] = useState<{ checked: boolean; run: RunResult | null }>({ checked: false, run: null });

  useEffect(() => {
    const match = window.location.pathname.match(/^\/runs\/([^/]+)\/?$/);
    const runId = match ? decodeURIComponent(match[1]) : null;
    setState({ checked: true, run: runId ? loadRunLocally(runId) : null });
  }, []);

  if (!state.checked) {
    return <p className="m-0 text-[0.95rem] text-[var(--text-muted)]">Looking for this page…</p>;
  }

  if (state.run) {
    return (
      <div className="flex flex-col gap-4">
        <p className="m-0 text-[0.9rem] text-[var(--text-muted)]">
          Shown from the copy saved in this browser when the run finished.
        </p>
        <RunDetail run={state.run} />
      </div>
    );
  }

  return (
    <div className="sheet flex max-w-[64ch] flex-col gap-4 px-5 py-7 sm:px-8">
      <h1 className="m-0 text-[2.15rem] leading-[1.06]">This run record was not found</h1>
      <p className="m-0 text-[1rem] text-[var(--text-muted)]">
        That run ID is not in memory or in the saved evidence. Runs made on the live server are only kept for a while, so start a fresh replay from the console.
      </p>
      <div>
        <Link href="/" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-[0.95rem] font-semibold text-white no-underline hover:bg-[var(--accent-hover)]">
          Return to the run console
        </Link>
      </div>
    </div>
  );
}
