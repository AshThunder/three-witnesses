export type CheckerVersion = "v1" | "v2";
export type RunMode = "replay" | "live" | "stub";
export type Verdict = "backed" | "unbacked" | "contradicted" | "unclaimed_change";

export interface Scenario {
  id: string;
  title: string;
  prompt: string;
  summary: string;
  failure_mode: string;
  seed_order_count: number;
}

export interface ToolCallRecord {
  tool_name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface DbChange {
  table: string;
  row_id: number;
  change_type: "inserted" | "updated" | "deleted";
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  summary: string;
}

export interface WitnessRow {
  id: string;
  action: string;
  target_id: number;
  agent_said: string;
  tool_returned: string;
  db_shows: string;
  verdict: Verdict;
  reason: string;
  checker_version: CheckerVersion;
}

export interface RunStats {
  total_rows: number;
  backed: number;
  contradicted: number;
  unbacked: number;
  unclaimed_change: number;
  mismatches: number;
}

export interface RunResult {
  run_id: string;
  scenario_id: string;
  scenario_title: string;
  prompt: string;
  mode: RunMode;
  source: "real_run" | "test_fixture";
  fixture_note?: string;
  checker_version: CheckerVersion;
  release: string;
  environment: string;
  model: string;
  created_at: string;
  duration_ms: number;
  input_tokens: number;
  output_tokens: number;
  summary: string;
  tool_calls: ToolCallRecord[];
  db_changes: DbChange[];
  witnesses: WitnessRow[];
  stats: RunStats;
  trace_id: string | null;
  trace_url: string | null;
  sentry_enabled: boolean;
}

export interface BeforeAfterPair {
  scenario_id: string;
  scenario_title: string;
  v1: RunResult | null;
  v2: RunResult | null;
}

export interface HealthInfo {
  status: string;
  app_name: string;
  release: string;
  environment: string;
  sentry_enabled: boolean;
  live_ready: boolean;
}
