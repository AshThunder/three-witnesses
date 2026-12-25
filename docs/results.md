# Held-out evaluation results

All numbers below come from real live runs of `google:gemini-3.5-flash-lite` on 25 Dec 2026 (WAT). Each saved run is marked `source: "real_run"`. Nothing here is from the Phase A stub fixtures.

The three held-out scenarios were added after Checker v1 and Checker v2 were written, and the checker was not changed after these runs. They are hidden from the run console so the demo still shows the original three scenarios.

Each scenario has a **failure** variant with a planted silent side effect, and a **control** variant with the same orders and prompt but no planted bug.

| Scenario | Planted failure |
| --- | --- |
| Expired trials | `cancel_order` on locked trial #503 returns `ok: true` and leaves the row unchanged. |
| Approved refunds | `issue_refund` on locked order #602 returns `ok: true` and inserts no refund. |
| Abandoned carts | Deleting draft #702 also deletes active order #701, and the tool still returns `ok: true`. |

Each variant was run 3 times under Checker v1 (`release: three-witnesses@v1`, `environment: before`) and 3 times under Checker v2 (`release: three-witnesses@v2`, `environment: after`). 36 runs total.

## Summary

"Caught" means the checker flagged the planted problem. "False positives" means a mismatch flag that was not the planted problem, including any mismatch on a control run.

| Scenario | Variant | Checker | Runs | Claims (total) | Mismatches flagged | Planted failure caught | False positives | Median latency | Median tokens |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Expired trials | failure | v1 | 3 | 12 | 0 | 0 / 3 | 0 | 6.8 s | 2,690 |
| Expired trials | failure | v2 | 3 | 12 | 3 | 3 / 3 | 0 | 6.3 s | 2,650 |
| Expired trials | control | v1 | 3 | 12 | 0 | n/a | 0 | 6.8 s | 2,659 |
| Expired trials | control | v2 | 3 | 12 | 0 | n/a | 0 | 4.1 s | 2,638 |
| Approved refunds | failure | v1 | 3 | 6 | 0 | 0 / 3 | 0 | 3.2 s | 2,247 |
| Approved refunds | failure | v2 | 3 | 6 | 3 | 3 / 3 | 0 | 2.0 s | 2,285 |
| Approved refunds | control | v1 | 3 | 6 | 0 | n/a | 0 | 4.2 s | 2,257 |
| Approved refunds | control | v2 | 3 | 6 | 0 | n/a | 0 | 3.2 s | 2,273 |
| Abandoned carts | failure | v1 | 3 | 6 | 0 | 0 / 3 | 0 | 1.9 s | 2,262 |
| Abandoned carts | failure | v2 | 3 | 6 | 3 | 3 / 3 | 0 | 1.8 s | 2,265 |
| Abandoned carts | control | v1 | 3 | 6 | 0 | n/a | 0 | 1.8 s | 2,266 |
| Abandoned carts | control | v2 | 3 | 6 | 0 | n/a | 0 | 2.5 s | 2,265 |

Totals across the 36 runs: 96 agent claims. On the 9 failure runs per checker, v1 caught 0 of 9 planted failures and v2 caught 9 of 9. Across all 18 control runs, both checkers flagged 0 false positives. Total tokens recorded by the app: 86,061.

The planted failure did happen in every failure run: the locked cancel left #503 unchanged, the locked refund wrote no refund for #602, and the cascade deleted #701. Every control run changed only the rows the task asked for.

## Variance and flakiness

- Checker outcomes did not vary. Every repeat of the same scenario, variant, and checker gave the same verdicts, and the claim count was identical across repeats.
- The model did vary in tool-call order (for example, which notice it sent first). That did not change the database result or the verdicts.
- Latency varied a lot. Most runs finished in about 2 to 7 seconds, but four successful runs took 9.2 s, 11.5 s, 14.9 s, and 19.8 s. Those slow runs are included in the ranges, not dropped.
- The Gemini API returned 503 (high demand) twice and 429 (quota) several times. The script retried and every planned run eventually completed. Some failed attempts still created partial Sentry conversations with low or zero token counts. Those partial attempts are not counted in the table.
- In the expired-trials failure runs, the agent also sent a cancellation notice for #503 even though that order was never cancelled. The notice row really was inserted, so both checkers marked the notice claim as backed. The contradiction is only on the cancel claim.

## Sentry verification

`sentry span list` found all 36 held-out trace IDs in `gold-tek/python`. Sampled spans carry `release: three-witnesses@v1` or `three-witnesses@v2`, and environment filters `before` and `after` matched the corresponding traces. Each trace contains `witness.run`, `gen_ai.invoke_agent`, `gen_ai.chat`, `gen_ai.execute_tool`, `db`, and `witness.check` spans.

Best traces for screenshots:

| What it shows | Trace ID | Run |
| --- | --- | --- |
| v2 catches the silent refund no-op on #602 (`contradicted`) | `aee2e53ebd75450ea5fd5db29c31f9ac` | `run-19f239eeaf` |
| v2 catches the silent cascade delete of #701 (`unclaimed_change`) | `1867db6a7efe4a36af7872b510fd8ff7` | `run-c31652e93f` |
| v2 catches the locked trial cancel on #503 (`contradicted`) | `9bafdf2ebb2d4c8fa61c459ba4191c83` | `run-6cf22a396f` |
| v1 on the same cascade failure, 2 checks, both backed, #701 deletion not flagged | `a6951f88a9f24f88a7333467720d0ea1` | `run-a8ec7e5a9d` |

Raw runs: `evidence/heldout/*.json`. Machine-readable summary: `evidence/heldout/summary.json`.
