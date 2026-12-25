import type { CheckerVersion, RunResult, WitnessRow } from "./types";

export interface Payoff {
  claimed: number;
  confirmed: number;
  contradicted: number;
  unbacked: number;
  unclaimed: number;
  mismatches: number;
  disputed: WitnessRow | null;
}

export function payoffOf(run: RunResult): Payoff {
  const rows = run.witnesses;
  const claimedRows = rows.filter((r) => r.verdict !== "unclaimed_change");
  return {
    claimed: claimedRows.length,
    confirmed: claimedRows.filter((r) => r.verdict === "backed").length,
    contradicted: rows.filter((r) => r.verdict === "contradicted").length,
    unbacked: rows.filter((r) => r.verdict === "unbacked").length,
    unclaimed: rows.filter((r) => r.verdict === "unclaimed_change").length,
    mismatches: rows.filter((r) => r.verdict !== "backed").length,
    disputed: rows.find((r) => r.verdict !== "backed") ?? null,
  };
}

export function plural(n: number, one: string, many = one + "s"): string {
  return n + " " + (n === 1 ? one : many);
}

export function checkerLabel(v: CheckerVersion): string {
  return v === "v1" ? "Checker v1, trusts tool results" : "Checker v2, checks the database";
}

export function actionLabel(row: WitnessRow): string {
  const verb = row.action.replace(/_/g, " ");
  return verb.charAt(0).toUpperCase() + verb.slice(1) + " #" + row.target_id;
}
