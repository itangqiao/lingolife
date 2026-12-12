# Story

- User path: /story/reading?level=A2 → chapter → completion and directory refresh.
- Existing standalone script: `STORY_PLAYWRIGHT_MODULE="$PROGRESS_PLAYWRIGHT_MODULE" STORY_CHROME_PATH="$PROGRESS_CHROME_PATH" node apps/web/scripts/story-directory-browser.mjs` after web build in a clean disposable checkout. It serves dist and API fixtures through Playwright routing itself; no preview needed.
- Proof: existing desktop/mobile assertions, including stale directory and saved state. No screenshot claim.
- DB proof: `STORY_DB_VERIFY=1 npm run story:verify-db` with CI's disposable DB, verify old revision identity and completion.
- Limits: standalone browser script has no direct current CI invocation; fixture API only.