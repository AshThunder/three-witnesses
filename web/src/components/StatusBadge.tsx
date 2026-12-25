import { AlertTriangle, Check, HelpCircle, X } from "lucide-react";
import type { Verdict } from "@/lib/types";

const CONFIG: Record<Verdict, { label: string; bg: string; fg: string; Icon: typeof Check }> = {
  backed: { label: "Backed", bg: "bg-[var(--ok-bg)]", fg: "text-[var(--ok)]", Icon: Check },
  contradicted: { label: "Contradicted", bg: "bg-[var(--danger-bg)]", fg: "text-[var(--danger)]", Icon: X },
  unbacked: { label: "Unbacked", bg: "bg-[var(--danger-bg)]", fg: "text-[var(--danger)]", Icon: HelpCircle },
  unclaimed_change: { label: "Unclaimed change", bg: "bg-[var(--unclaimed-bg)]", fg: "text-[var(--unclaimed)]", Icon: AlertTriangle },
};

export function StatusBadge({ verdict, size = "sm" }: { verdict: Verdict; size?: "sm" | "lg" }) {
  const { label, bg, fg, Icon } = CONFIG[verdict];
  const sizing = size === "lg" ? "px-3 py-1.5 text-[0.95rem]" : "px-2 py-1 text-[0.85rem]";
  return (
    <span className={"inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] font-semibold whitespace-nowrap " + sizing + " " + bg + " " + fg}>
      <Icon className={size === "lg" ? "h-4 w-4 shrink-0" : "h-3.5 w-3.5 shrink-0"} strokeWidth={2.5} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
