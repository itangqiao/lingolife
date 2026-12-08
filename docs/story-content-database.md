# Story content storage and publishing

The story runtime uses PostgreSQL exclusively. The original 24 chapters (A2 12, B1 6, B2 6) are seeded by the migration `20261209000000_story_content_store`. The portable fixture `packages/db/content/story-v1.json` is for migration verification and editing examples only; it is not a runtime fallback.

## Upgrade an existing installation

Back up the existing PostgreSQL database first. After pulling this branch:

```sh
npm ci
npm run db:generate
npm run db:migrate
npm run build
npm run dev
```

The migration creates eight curriculum/dictionary tables and inserts all initial chapters, targets, sources and asset references in one transaction. It backfills the existing `StoryChapterCompletion.revisionId` using stable level/index identities without deleting learning data. Existing unmatched legacy completion rows are retained; review them manually. Old running frontends must be refreshed after upgrading, because chapter completion now includes the displayed revision ID.

## Content editor workflow (CLI)

```sh
# Export live, published content into a new file (refuses to overwrite a file).
npm run story:export -- ./curriculum.json
# Or export the latest drafts and published versions.
npm run story:export -- ./curriculum-drafts.json --drafts
# Edit a copy of the exported JSON. Import without changing visible chapters.
npm run story:import -- ./curriculum-edit.json
# Review the JSON, then publish the same package.
npm run story:import -- ./curriculum-edit.json --publish
```

A package contains `format: 1`, `seasons`, `assets` and `chapters`. It may contain only the chapters being changed. Add a volume to the season metadata before appending a chapter. The validator enforces stable IDs/indices, level-specific length and target ranges, actual target occurrences, three comprehension options and two narrative choices, valid recall rules, known assets and prior publication for sequential chapters and review targets. CEFR source tags are preserved; this validator is not a full linguistic CEFR certification.

Identical imports are idempotent against the latest revision. Changed content creates a new revision. Published revision payloads and their linked senses are immutable through the import workflow. Publishing a draft changes only its published timestamp. A completed chapter continues to read its historical revision, and the next chapter's opening comes from the previous completed revision. A learner who opened an older published version can finish that version.

The importer uses a serializable transaction. It is intentionally a local administrative CLI, not an unauthenticated web write endpoint. Existing season/volume metadata is currently preserved by upsert; editing existing labels and a browser-based editor are follow-up work.

## Storage

- `StorySeason`, `StoryVolume`, `StoryChapter`: stable curriculum structure.
- `StoryRevision`: versioned metadata, JSONB scenes, paragraphs, comprehension exercises, narrative choices and conditional recalls.
- `Lexeme`, `LexemeSense`, `StoryRevisionTarget`: reusable dictionary entries, curated forms, specific meaning/source, and ordered chapter associations.
- `StoryAsset`: independent references to 19 existing SVG renderer assets. The actual SVG renderers remain in the web bundle; external media storage/upload is future work.
- Existing `Word` and vocabulary encounter tables remain the learner's personal records. The story engine matches shared dictionary entries to those records by normalized spelling/curated forms; it does not promote mastery or create personal vocabulary automatically.
- `StoryChapterCompletion`: pinned content revision, original level/index, choice, score, answer and difficulty.

No Redis or separate object-storage service is needed for this migration. The original non-story life-event and other practice content, independent character management, AI authoring, and a graphical CMS are outside the first migration. Database export now includes curriculum data.

## Verification

`npm run test` runs fixture and route tests. CI additionally migrates an isolated PostgreSQL database and verifies all 24 chapters, exact seeded content, repeated import, draft publication, and historical revision pinning. The integration script mutates its test database and must never be run against the learner's database; it requires `STORY_DB_VERIFY=1` and an empty learning-history database.
