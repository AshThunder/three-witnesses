import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import type { Verdict } from "@/lib/types";

const CONFIG: Record<
  Verdict,
  { label: string; bg: string; fg: string; Icon: typeof CheckCircle2 }
> = {
  backed: { label: "Backed", bg: "bg-[var(--ok-bg)]", fg: "text-[var(--ok)]", Icon: CheckCircle2 },
  contradicted: { label: "Contradicted", bg: "bg-[var(--danger-bg)]", fg: "text-[var(--danger)]", Icon: XCircle },
  unbacked: { label: "Unbacked", bg: "bg-[var(--danger-bg)]", fg: "text-[var(--danger)]", Icon: HelpCircle },
  unclaimed_change: { label: "Unclaimed change", bg: "bg-[var(--unclaimed-bg)]", fg: "text-[var(--unclaimed)]", Icon: AlertTriangle },
};

export function StatusBadge({ verdict }: { verdict: Verdict }) {
  const { label, bg, fg, Icon } = CONFIG[verdict];
  return (
    <span className={"inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-semibold " + bg + " " + fg}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
