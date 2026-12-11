# CI performance baseline and rollout

Baseline: main 47701904b56eda7c5049b00723055d28a5bf7098, sampled on 2026-12-12 (Asia/Singapore).

The sample is the latest pull_request run for each of 20 most recently updated PRs, not the 20 consecutive workflow runs. Durations are rounded seconds between first and last timestamped job log lines, and Node TAP API suite durations. The connector omits run creation/start timestamps, so queue delay is unmeasured. 19 successes and one failure (#994, Chromium strict locator).

| Run | Job log span (s) | API test (s) |
|---|---:|---:|
| 921 | 281 | 185 |
| 926 | 342 | 222 |
| 932 | 385 | 256 |
| 935 | 320 | 212 |
| 943 | 425 | 292 |
| 947 | 374 | 252 |
| 951 | 332 | 217 |
| 952 | 387 | 262 |
| 957 | 327 | 217 |
| 960 | 324 | 212 |
| 966 | 395 | 271 |
| 967 | 394 | 264 |
| 972 | 405 | 277 |
| 974 | 383 | 261 |
| 976 | 332 | 219 |
| 978 | 328 | 218 |
| 979 | 431 | 295 |
| 982 | 297 | 194 |
| 990 | 323 | 188 |
| 994 | 430 | 283 |

Median job span: 358 s; median API test: 237 s. Target: roughly 50% lower wall-clock full validation, measured from earliest job start to final required gate completion, with queue delay and aggregate runner-minutes tracked separately when raw timestamps are available.

## Implementation

- Two Node test runner shards, isolated PostgreSQL service per runner, existing test file glob retained. Runtime transpilation keeps ts-node decorator semantics; a dedicated full test-inclusive TypeScript check remains mandatory. Local test commands unchanged.
- Parallel API build/database validation and web build/test/browser validation. All three database integration scripts and migration check retained. Chromium consumes the same web build in its own lane; no second build or cross-run cached build is trusted.
- Conservative browser selection: only documentation-only PR diffs skip the browser; workflow, shared dependencies, source changes, direct pushes and manual runs validate it. Core checks still run for all unproven trees.
- Stable build-and-test required check aggregates every mandatory lane. Existing same-tree merge proof, cancellation, npm cache, read-only permissions and isolated database credentials retained.

## Acceptance (pending real Actions)

- Confirm both shard TAP test totals sum to the baseline for the same test tree, zero missing or failed tests, full test-source typecheck, database scripts, web build/test, Chromium screenshots and final tree artifact.
- Compare wall-clock critical path and aggregate runner time against baseline; document queue delays if raw API timestamps become available. Tune shard count only from measurements.
- Review check status behavior on failure, cancellation, docs-only PR and post-merge tree reuse. Do not merge until all required checks succeed. No application behavior or database schema changes.
