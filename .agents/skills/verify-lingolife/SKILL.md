---
name: verify-lingolife
description: Verify LingoLife changes with its existing tests, real Chromium fixture journeys, isolated PostgreSQL integration tests and CI evidence. Use when asked to validate a feature, investigate failed acceptance, or assess merge readiness.
---

# Verify LingoLife

Read the relevant entry in [features/README.md](features/README.md). Verify the smallest affected user journey plus required CI gates; preserve all existing gates. Do not run unrelated checks simply because this skill exists.

## Inspect / Doctor (read-only)

From repository root, check `git status --short`, `git rev-parse HEAD HEAD^{tree}`, current PR head and CI attempt. Never use an older tree as proof. Check port ownership with `lsof -nP -iTCP:4173 -sTCP:LISTEN` (macOS) or `ss -ltn 'sport = :4173'` (Linux). Do not stop existing user processes. Use a clean disposable worktree for build/verification. If unavailable, report blocked.

The browser runner's `doctor` mode checks checkout cleanliness, installed browser tools and built index without starting anything. It does not attest that an arbitrary local dist matches HEAD.

## Launch / Drive / Evidence / Cleanup

Use Node 22, dependencies already installed, and the existing pinned Playwright 1.57.0 + Chromium (see CI). Do not download tools or overwrite local configuration without authorization. Set PROGRESS_PLAYWRIGHT_MODULE to the existing absolute Playwright module path, PROGRESS_CHROME_PATH to the existing executable path. In the disposable checkout:

```sh
npm run build -w @lingolife/web
node apps/web/scripts/verify-browser.mjs doctor
node apps/web/scripts/verify-browser.mjs progress
```

Other fixture modes: vocabulary, cms, content-import, world-handoff. The runner starts its own loopback Vite preview on strict port 4173, disables API/prototype proxying, verifies built HTML and rejects backend reads/writes, invokes the existing browser script, closes only its own server and writes a JSON receipt plus screenshots outside the checkout. Do not run against the user's dev service. CI uses the same runner for its existing suite and preserves artifact paths; the content-import trigger remains unchanged. The world-handoff script has assertions but no screenshot capture; report that limit.

Read the receipt, check each required phase and screenshot, and report failures or unverified items. Chromium with intercepted API is UI fixture evidence only. Inspect screenshots when visual quality is a requirement; existence is not visual review. Never call this a full-stack or user-Mac acceptance. Local builds are caller-attested, CI builds are tied to the checked-out candidate.

For API / database verification use the feature map and the exact existing CI commands with an explicitly disposable PostgreSQL instance; never use the README's persistent development DB, user .env, or the user's running app. Preserve existing opt-in flags and database safety checks. The browser runner never starts an API or DB. If a real joint UI/API/DB path is required, report it separately and obtain an isolated environment.

## Finish

Record feature, actual commit/tree, CI run/attempt, evidence paths, environment, check outcomes and unverified items in the PR. Use existing artifacts; no new task tracker or business changes. Do not merge unless authorized.
