# CMS

- User path: /cms → content catalog, editing, import preview, draft, review/publish.
- Run `node apps/web/scripts/verify-browser.mjs cms`; conditional content import: mode `content-import`; interaction handoff: mode `world-handoff`.
- Browser proof: existing script assertions for catalog, editor, draft/publish UI and stale responses; desktop/mobile screenshots for catalog. World-handoff has assertions only.
- DB proof: CI's `STUDIO_DB_VERIFY=1 npm run studio:verify-db -w @lingolife/api` and `STORY_DB_VERIFY=1 npm run story:verify-db` on a disposable initialized DB. Check immutable historical versions, stale-version rejection and learner snapshots.
- Limits: intercepted API, separate integration; no live combined UI/API/DB proof.