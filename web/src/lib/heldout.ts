import "server-only";
import summaryJson from "@/data/heldout/summary.json";
import type { CheckerVersion, RunResult } from "./types";

/**
 * Held-out evaluation data. These are verbatim copies of evidence/heldout/*.json
 * (36 live Gemini runs, source "real_run"). They are bundled with the frontend
 * because the backend replay loader only serves the top level of evidence/.
 */

export interface HeldoutRun extends RunResult {
  repeat: number;
  held_out: boolean;
  variant: "failure" | "control";
  db_before?: Record<string, Record<string, unknown>[]>;
  db_after?: Record<string, Record<string, unknown>[]>;
}

export interface HeldoutGroup {
  scenario_id: string;
  checker: CheckerVersion;
  runs: number;
  claims_total: number;
  mismatches_total: number;
  planted_caught_runs: number;
  false_positives: number;
  median_ms: number;
  traces: string[];
}

interface SummaryFile {
  source: string;
  model: string;
  runs: unknown[];
  groups: HeldoutGroup[];
}

const summary = summaryJson as unknown as SummaryFile;

// Statically import every held-out run so the bundler includes them.
import r01 from "@/data/heldout/heldout-cart-cascade-control-v1-r1.json";
import r02 from "@/data/heldout/heldout-cart-cascade-control-v1-r2.json";
import r03 from "@/data/heldout/heldout-cart-cascade-control-v1-r3.json";
import r04 from "@/data/heldout/heldout-cart-cascade-control-v2-r1.json";
import r05 from "@/data/heldout/heldout-cart-cascade-control-v2-r2.json";
import r06 from "@/data/heldout/heldout-cart-cascade-control-v2-r3.json";
import r07 from "@/data/heldout/heldout-cart-cascade-failure-v1-r1.json";
import r08 from "@/data/heldout/heldout-cart-cascade-failure-v1-r2.json";
import r09 from "@/data/heldout/heldout-cart-cascade-failure-v1-r3.json";
import r10 from "@/data/heldout/heldout-cart-cascade-failure-v2-r1.json";
import r11 from "@/data/heldout/heldout-cart-cascade-failure-v2-r2.json";
import r12 from "@/data/heldout/heldout-cart-cascade-failure-v2-r3.json";
import r13 from "@/data/heldout/heldout-refund-hold-control-v1-r1.json";
import r14 from "@/data/heldout/heldout-refund-hold-control-v1-r2.json";
import r15 from "@/data/heldout/heldout-refund-hold-control-v1-r3.json";
import r16 from "@/data/heldout/heldout-refund-hold-control-v2-r1.json";
import r17 from "@/data/heldout/heldout-refund-hold-control-v2-r2.json";
import r18 from "@/data/heldout/heldout-refund-hold-control-v2-r3.json";
import r19 from "@/data/heldout/heldout-refund-hold-failure-v1-r1.json";
import r20 from "@/data/heldout/heldout-refund-hold-failure-v1-r2.json";
import r21 from "@/data/heldout/heldout-refund-hold-failure-v1-r3.json";
import r22 from "@/data/heldout/heldout-refund-hold-failure-v2-r1.json";
import r23 from "@/data/heldout/heldout-refund-hold-failure-v2-r2.json";
import r24 from "@/data/heldout/heldout-refund-hold-failure-v2-r3.json";
import r25 from "@/data/heldout/heldout-trial-expiry-control-v1-r1.json";
import r26 from "@/data/heldout/heldout-trial-expiry-control-v1-r2.json";
import r27 from "@/data/heldout/heldout-trial-expiry-control-v1-r3.json";
import r28 from "@/data/heldout/heldout-trial-expiry-control-v2-r1.json";
import r29 from "@/data/heldout/heldout-trial-expiry-control-v2-r2.json";
import r30 from "@/data/heldout/heldout-trial-expiry-control-v2-r3.json";
import r31 from "@/data/heldout/heldout-trial-expiry-failure-v1-r1.json";
import r32 from "@/data/heldout/heldout-trial-expiry-failure-v1-r2.json";
import r33 from "@/data/heldout/heldout-trial-expiry-failure-v1-r3.json";
import r34 from "@/data/heldout/heldout-trial-expiry-failure-v2-r1.json";
import r35 from "@/data/heldout/heldout-trial-expiry-failure-v2-r2.json";
import r36 from "@/data/heldout/heldout-trial-expiry-failure-v2-r3.json";

const ALL: HeldoutRun[] = [
  r01, r02, r03, r04, r05, r06, r07, r08, r09, r10, r11, r12,
  r13, r14, r15, r16, r17, r18, r19, r20, r21, r22, r23, r24,
  r25, r26, r27, r28, r29, r30, r31, r32, r33, r34, r35, r36,
] as unknown as HeldoutRun[];

export function heldoutRuns(): HeldoutRun[] {
  return ALL;
}

export function findHeldoutRun(runId: string): HeldoutRun | null {
  return ALL.find((r) => r.run_id === runId) ?? null;
}

export function heldoutRun(
  scenario: string,
  variant: "failure" | "control",
  checker: CheckerVersion,
  repeat = 1,
): HeldoutRun | null {
  const id = "heldout-" + scenario + "-" + variant;
  return (
    ALL.find(
      (r) => r.scenario_id === id && r.checker_version === checker && r.repeat === repeat,
    ) ?? null
  );
}

export function heldoutGroup(scenarioId: string, checker: CheckerVersion): HeldoutGroup | null {
  return summary.groups.find((g) => g.scenario_id === scenarioId && g.checker === checker) ?? null;
}

export interface HeldoutTotals {
  failureRunsPerChecker: number;
  v1Caught: number;
  v2Caught: number;
  controlRuns: number;
  controlFalsePositives: number;
  totalRuns: number;
  model: string;
}

export function heldoutTotals(): HeldoutTotals {
  const sum = (pred: (g: HeldoutGroup) => boolean, field: keyof HeldoutGroup) =>
    summary.groups.filter(pred).reduce((acc, g) => acc + (g[field] as number), 0);
  const isFailure = (g: HeldoutGroup) => g.scenario_id.endsWith("-failure");
  const isControl = (g: HeldoutGroup) => g.scenario_id.endsWith("-control");
  return {
    failureRunsPerChecker: sum((g) => isFailure(g) && g.checker === "v1", "runs"),
    v1Caught: sum((g) => isFailure(g) && g.checker === "v1", "planted_caught_runs"),
    v2Caught: sum((g) => isFailure(g) && g.checker === "v2", "planted_caught_runs"),
    controlRuns: sum(isControl, "runs"),
    controlFalsePositives: sum(isControl, "false_positives"),
    totalRuns: sum(() => true, "runs"),
    model: summary.model,
  };
}

export const HELDOUT_SCENARIOS = [
  {
    key: "trial-expiry",
    name: "Expired trials",
    planted: "cancel_order on locked trial #503 returns ok: true and leaves the row unchanged.",
  },
  {
    key: "refund-hold",
    name: "Approved refunds",
    planted: "issue_refund on locked order #602 returns ok: true and inserts no refund.",
  },
  {
    key: "cart-cascade",
    name: "Abandoned carts",
    planted: "Deleting draft #702 also deletes active order #701, and the tool still returns ok: true.",
  },
] as const;
