import { ArrowUpRight } from "lucide-react";

export function TraceLink({
  url,
  traceId,
  label = "Sentry trace",
  tone = "light",
  className = "",
}: {
  url: string | null | undefined;
  traceId?: string | null;
  label?: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  if (url) {
    const color = tone === "dark" ? "text-white" : "text-[var(--accent)]";
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className={"inline-flex min-h-[44px] items-center gap-1 text-[0.9rem] font-medium underline " + color + " " + className}
      >
        <span>{label}</span>
        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="sr-only"> (opens Sentry in a new tab)</span>
      </a>
    );
  }
  if (traceId) {
    return (
      <span className={"data text-[0.85rem] text-[var(--text-muted)] " + className}>
        Trace {traceId}
      </span>
    );
  }
  return (
    <span className={"text-[0.85rem] text-[var(--text-muted)] " + className}>No Sentry trace recorded</span>
  );
}
