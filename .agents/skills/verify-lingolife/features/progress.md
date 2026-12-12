# Progress

- User path: /progress → overview, tabs, refresh and recommended learning action.
- Run `node apps/web/scripts/verify-browser.mjs progress`.
- Proof: overview-scoped 75% locator, tabs, layout, data/error states and learning navigation; existing desktop/mobile screenshots.
- DB and API proof: relevant API unit tests and CI's PostgreSQL recovery check preserve stored history.
- Limits: fixture API, no actual learner progress touched.