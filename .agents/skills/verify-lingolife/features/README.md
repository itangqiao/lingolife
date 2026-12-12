# Verification feature map

Read only the affected feature. Paths are relative to repository root; CI remains authoritative for mandatory checks.

| Feature | Existing browser entry | Existing API / DB evidence | Current coverage |
| --- | --- | --- | --- |
| [CMS](cms.md) | cms-catalog, content-import, cms-world-handoff | studio/story DB | Fixture UI + separate integration |
| [Vocabulary](vocabulary.md) | vocabulary-center | breadth DB | Fixture UI + separate integration |
| [Reading](reading.md) | cms-catalog | story DB, reading audit | Fixture UI + separate integration |
| [Story](story.md) | story-directory | story DB | Standalone fixture + integration |
| [Progress](progress.md) | progress | API tests, DB recovery | Fixture UI + separate integration |

CI directly runs progress, vocabulary and cms-catalog on non-doc-only changes; content-import is conditional on the existing explicit path filter. The runner sets LINGOLIFE_PROGRESS_ONLY=1 to prevent progress's legacy implicit CMS invocation; CI explicitly runs CMS once. Direct legacy progress calls retain their original behavior. World-handoff and story-directory have no direct call in the audited CI; cms-catalog contains no invocation of either. Treat these as standalone until indirect coverage is proven. Do not claim every feature is exercised by the CI browser lane.

Common: `npm run test -w @lingolife/api`, `npm run test -w @lingolife/web`, `npm run build -w @lingolife/web`, and from apps/api `npx --no-install tsc -p tsconfig.ci.json` after Prisma generation. Read .github/workflows/ci.yml for isolated database initialization, opt-in flags, reading identity audit and restore rehearsal. Never point those commands at personal data.
