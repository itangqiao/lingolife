# Vocabulary

- User path: vocabulary center → list, tabs, batch review, learning navigation.
- Run `node apps/web/scripts/verify-browser.mjs vocabulary`.
- Browser proof: existing vocabulary-center script checks navigation, failure/retry states and responsive layout; inspect screenshots when relevant.
- DB proof: `BREADTH_DB_VERIFY=1 npm run breadth:verify-db -w @lingolife/api` in CI's disposable DB; preserve vocabulary history, imports and review behavior.
- Limits: fixture API; no personal vocabulary or live combined UI/DB proof.