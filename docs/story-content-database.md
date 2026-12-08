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

The importer uses a serializable transaction. The administrative CLI is retained alongside the protected visual CMS described below. Existing season/volume metadata is currently preserved by upsert; editing existing labels remains follow-up work.

## Storage

- `StorySeason`, `StoryVolume`, `StoryChapter`: stable curriculum structure.
- `StoryRevision`: versioned metadata, JSONB scenes, paragraphs, comprehension exercises, narrative choices and conditional recalls.
- `Lexeme`, `LexemeSense`, `StoryRevisionTarget`: reusable dictionary entries, curated forms, specific meaning/source, and ordered chapter associations.
- `StoryAsset`: independent references to 19 existing SVG renderer assets. The actual SVG renderers remain in the web bundle; external media storage/upload is future work.
- Existing `Word` and vocabulary encounter tables remain the learner's personal records. The story engine matches shared dictionary entries to those records by normalized spelling/curated forms; it does not promote mastery or create personal vocabulary automatically.
- `StoryChapterCompletion`: pinned content revision, original level/index, choice, score, answer and difficulty.

No Redis or separate object-storage service is needed for this migration. The original non-story life-event and other practice content, independent character management is outside the first migration. Database export now includes curriculum data.

## Verification

`npm run test` runs fixture and route tests. CI additionally migrates an isolated PostgreSQL database and verifies all 24 chapters, exact seeded content, repeated import, draft publication, and historical revision pinning. The integration script mutates its test database and must never be run against the learner's database; it requires `STORY_DB_VERIFY=1` and an empty learning-history database.

## Browser content studio

The sidebar has a **内容工作台** (Content Studio) entry. To enable it, generate a random secret on your local machine, for example:

```sh
openssl rand -hex 32
```

Add the result to the API's local root `.env` as `LINGO_CMS_TOKEN`, restart the API, and enter the token in the studio. The value must be at least 24 characters. It is not persisted in browser storage or committed to the repository. All CMS endpoints reject requests without the correct token, including read endpoints. This is single-owner local administration; if deploying beyond loopback, use HTTPS and proper authentication/access controls.

- Filter by A2/B1/B2 and search chapters. Create a new chapter in an existing volume, or import a content package containing new volumes.
- Edit metadata, scenes and paragraphs, linked vocabulary senses, comprehension options, reference answers, choices and historical recall rules.
- Review the live word/target counts, preview the reader, and run server-side structural validation.
- Saving creates a new immutable draft revision. Publishing requires a separate explicit action on the latest saved draft. The importer compares the expected latest revision inside the database transaction; stale edits are rejected rather than silently overwriting another editor's work.
- View historical versions and create a new draft from an edited historical version. Export a chapter as JSON or import a complete content package as drafts. Published learner revisions stay pinned.
- Browse shared dictionary senses and existing SVG assets. Editing sense content creates a new linked sense when needed; a standalone dictionary authoring tool and external media uploads remain future work.
- The editor warns about unsaved chapter edits on chapter changes, sidebar navigation and page reload.

The HTTP integration test runs the real Nest API on loopback against the isolated CI PostgreSQL database; it checks missing/incorrect token rejection, catalog access, validation, stale revision rejection, saving drafts, publishing the latest revision, and historical learner content. The browser still needs manual interaction acceptance testing.

## AI chapter authoring

In Content Studio choose A2, B1 or B2, choose the existing local Codex CLI or configured OpenAI-compatible API provider, and optionally enter a story direction (up to 500 characters). The existing provider login/configuration is reused; there is no separate model credential input. Select **生成下一章草稿候选** to generate a single chapter.

The server determines the next stable chapter ID and uses the latest registered volume. It requires the earlier chapter sequence to have published versions. Context contains the two most recent published chapters, both of their choice outcomes and next openings, up to 30 previous chapter titles/topics, registered asset keys, level-specific word/target limits, and at most 24 review and 12 new candidate senses. The prose must work with either choice; the engine does not bind a shared chapter to one learner's personal plot selection.

Optional personalization uses at most 500 current-bank word records (or the latest 500 words if no bank is selected) and up to 2,000 recent relevant lookup/recall events to prioritize review candidates. New dictionary candidates must have an existing level-eligible sense/source. Raw learner answers, account identity, record IDs and credentials are not included in the model prompt. Existing story data and candidate terms are sent to the selected model provider; the user explicitly confirms generation. The default is no personal vocabulary context.

The model returns JSON. Server validation enforces the chapter identity, level-specific length and target counts, exact target occurrences, same-sense previous candidates for review, registered art, comprehension/branch structures, and at least two review targets when available. Model-supplied CEFR/source fields are discarded; exact matches to already stored candidate senses retain their existing evidence. Unmatched new terms carry no evidence. This remains editorial validation, not full CEFR certification or a measured i+1 guarantee. Coverage is a sample of recorded vocabulary, not actual knowledge.

A successful result is a read-only preview in the editor. Saving uses the existing optimistic-concurrency draft endpoint; publishing is separate and explicit. Failed JSON or structural checks do not save data. A process-wide generation lock prevents multiple concurrent AI chapter requests. Generation is synchronous and uses existing provider timeout limits; retry manually after a failure. Generated prose and difficulty need human review. Automated tests use deterministic mock model responses and do not consume actual provider credits.

## Unified vocabulary and sense-level review

Migration `20261209010000_shared_lexicon` backfills shared lexeme links for existing personal vocabulary records. Manual word creation, bank imports and legacy imports register shared spelling keys in the same database transaction. Normalized NFKC spelling and apostrophe normalization are used for the shared dictionary; original personal words, meanings, bank memberships and mastery remain intact. A spelling link is not a claim of equivalent sense or mastery.

Content Studio's dictionary can filter by personal bank (IELTS, graduate exam or any other bank), search English/Chinese meanings, filter A1–C2 and review status, and paginate at 50 lexemes per page. A lexeme may have several meanings at different levels. Statuses distinguish ungraded, existing source supplied but pending confirmation, and manually confirmed source/level. The administrator must explicitly confirm a specific meaning, CEFR level and HTTPS source; the server does not independently verify that source's content. New imported spellings are left ungraded. Existing seed citations are not automatically marked reviewed. Editing a sense creates a separate immutable record when its meaning, grade or source changes; existing story revisions retain their original associations.

Personalized AI generation retrieves up to 120 manually reviewed, level-eligible senses from the selected bank, independent of the 500-word coverage sample; at most 12 new candidates enter the prompt. Existing story reviews continue to use their historical sense evidence and word-level recall ranking. An IELTS or graduate-exam bank name is not itself CEFR evidence. Sense review does not update personal mastery. No comprehensive external CEFR corpus is bundled, and full-text CEFR or i+1 measurement still requires separate work.

The integration suite checks two banks sharing one lexeme, independent levels, explicit review, idempotent sense registration, correct bank/level filtering, and AI selection that excludes above-level reviewed senses. Test-only sources are synthetic, not real grading claims.

## External CEFR vocabulary profiles

The original CSV files in `packages/db/content/cefr/` are preserved byte-for-byte from Open Language Profiles, including source duplicates, POS, themes and notes. Source versions and Git blob SHA-1 values are checked before importing. Attribution and original terms are retained in `UPSTREAM-README.md` and the database source registry.

- CEFR-J Wordlist 1.5, Yukio Tono, Tokyo University of Foreign Studies: 7,799 original rows (A1 1,164; A2 1,411; B1 2,446; B2 2,778). The upstream repository permits research/commercial use with proper citation. The official site also provides 1.6; this package deliberately pins the available CSV 1.5, not 1.6. Review the applicable source terms before redistribution or commercial deployment.
- Octanove Vocabulary Profile C1/C2 1.0, Octanove Labs: 2,136 original rows (C1 1,111; C2 1,025), CC BY-SA 4.0. Original data is unchanged; keep its attribution and license on redistribution of the dataset and its adaptations. This license applies to the imported data, not an assertion about every other project component.

After applying the new Prisma migration and generating the client, run:

```sh
npm run profile:import
```

The import registers 9,935 source rows under separate source/version records in PostgreSQL, preserves raw metadata and is repeatable without duplicating records. The shared Lexeme keys are normalized; original headwords, multiple POS/level rows and source duplicates are retained. The external profiles contain no independently verified specific Chinese meanings; this import never creates reviewed LexemeSense records, never promotes mastery, and never adds thousands of words to a learner's personal banks.

Content Studio → Vocabulary dictionary displays source-specific headword/POS grades and their licenses. The word-profile level filter is separate from the sense-level filter. The chapter validation/AI preview includes a conservative exact-surface lexical audit. All matching levels at or below target, all matching levels above target, mixed levels, and unlisted forms are counted separately. This is a screening report only: there is no automatic lemmatization, POS disambiguation or contextual sense classification. Multiword/variant headwords are kept intact and not split into inferred levels. No source rows means the audit is unavailable. Edits invalidate the displayed scan until revalidation. The AI's reviewed-sense eligibility remains unchanged; word-level profiles are not promoted into reviewed meanings.

The isolated PostgreSQL integration test imports both pinned sources twice and checks row counts, unchanged sense counts/mastery, exact-surface scan accounting and CMS filter responses. The original CSV data is independent of the runtime application logic.

## Morphology and personal reading difficulty

The API pins the MIT-licensed Compromise 14.14.4 English NLP package (https://github.com/spencermountain/compromise). The adapter keeps original token positions and uses contextual POS tags plus the library's noun/verb/adjective transforms to suggest inflection roots. The exact source surface match takes precedence. If only a predicted root matches, its reference POS must be compatible; source level ambiguity is kept. The adapter uses pinned internal transform methods, with fallback to original tokens if token alignment or NLP fails. This is an advisory screening tool: names, contractions, uncommon inflections and contextual meanings may remain unresolved.

Chapter validation and AI preview report exact and inferred profile matches, candidate roots, POS hints, level ambiguity and unlisted forms. Personal difficulty analysis queries every relevant personal vocabulary key, independently of the previous 500-word candidate-ranking sample. It separates exact recognized records, exact marked-new records, inferred recognized/new, conflicting normalized records, and unassessed forms. No mastery records are changed. The story reader also shows the analysis for the actual selected opening, recall and chapter body.

Review suggestions use editorial heuristics: more than 5% explicitly marked new word occurrences triggers a pre-study suggestion, while more than 10% uncertain/inferred occurrences triggers additional assessment. These thresholds do not certify real comprehension, CEFR level, or i+1. A full sense-disambiguation model and adaptive text revision remain future work.

The updated tests cover original token counts, plural/irregular and past-tense forms, ambiguity, exact-source precedence, POS compatibility, coverage accounting, uncapped relevant word lookup and database-backed report delivery.

## AI difficulty revision
In Content Studio, open a valid chapter, choose the existing AI provider, optionally give an editorial direction and opt into personal vocabulary hints, then generate a rewrite preview. The server recomputes the original and revised lexical reports, and only accepts replacement paragraphs for each existing scene. Identity, exact target expressions, target meanings, scene captions/assets, exercises, answer key, recall and narrative choices are preserved structurally. A rewrite must pass the existing bundle validation and change the text. Preserving semantic continuity and exercise answerability still requires editorial review.
The comparison reports word count, above-level and ambiguous source-profile indicators, unlisted forms, and (if opted in) personal marked-new and recognized indicators. A lower flagged rate is a heuristic improvement, not proof of easier comprehension. Before adopting, compare the original and candidate scene text. Adoption edits only the local editor; draft saving and explicit publication remain separate. Stale revision checks happen before generation and again at saving. There is one model call per preview, no automatic multi-pass consumption and no database writes during preview.

## Learning-feedback adaptation
Migration `20261209030000_story_target_feedback` records target lookup, explicit understanding and latest recall self-assessment per published revision. A target can have feedback even without a linked personal Word; when linked, its existing encounter record is saved in the same transaction. No historical feedback is fabricated. Existing completion records remain intact.
The policy considers at most the latest five completed chapters of the selected level, excluding later/current chapters when opening a chapter. Insufficient evidence keeps standard pacing. Consolidation uses repeated hard self-ratings, low comprehension or recall results, or repeated unresolved lookup combined with comprehension errors. Stretch requires at least three completed chapters with correct comprehension, at least two easy ratings, no hard ratings or heavy unresolved lookup, and at least four recall responses with at least 80% self-reported success. Lookup counts are distinct target terms, not reading-time or failure measures. The mode changes focus size and recall workload within the same CEFR band; it does not change the published chapter or auto-promote the learner.
Opt-in CMS generation uses the proposed word-count and target-count subranges, and prioritizes recently missed terms. Only derived editorial guidance and selected vocabulary are sent to the model. Final validation retains the original level rules; suggestions are not guarantees. Repeated assessments retain the latest response per revision/target. A chapter revision that was not the completed revision does not contribute to the completed-history policy. Feedback is a heuristic and does not certify competence.

## Sense-specific learning evidence
Sense learning reuses `StoryTargetFeedback` joined through the exact published revision and target surface to `StoryRevisionTarget.senseId`. No new migration is required beyond the feedback migration above. No spelling-only transfer, guessed sense assignment, or historical evidence fabrication. Source review remains independent of learning evidence.
Each sense can be unassessed, looked up, explicitly understood, recalled, needs review, or have mixed feedback. Recall is self-assessed, not a verified active mastery test. Distinct chapter context counts deduplicate multiple revisions; recall counts are revision-target assessments, with repeated assessment of the same revision retaining the latest result. Success and omission across different contexts remain visible. A change to the dictionary sense identity is a separate sense unless explicitly linked in a future editorial process.
The reader displays evidence for the current exact sense and selects focus independently of the word's star rating. The same-level review list displays up to 30 senses with actual omission evidence. The dictionary CMS displays cross-level evidence for each specific sense. A separate sense practice/SRS engine is future work.
Opt-in AI generation prioritizes exact sense omissions and mixed feedback, and reduces priority of successfully recalled senses. Word-level feedback remains only a ranking fallback for unassessed senses; it is not treated as evidence about a particular meaning. Eligible new reviewed senses can be selected even when the spelling is already ACTIVE in the personal word bank. IDs and raw feedback are not sent to the model. Source-level sense identities are intentionally conservative; near-synonymous definitions or revised evidence are not automatically merged.

## FSRS sense review
The new migration creates `SenseReviewCard` and `SenseReviewLog` with independent cards per (senseId, level). The engine pins MIT-licensed ts-fsrs 5.2.3 (https://github.com/open-spaced-repetition/ts-fsrs), with requested retention 0.90 and deterministic (no fuzz) scheduling. This release supports the project's Node 22 runtime. Existing word-level review schedules remain intact.
The story homepage derives new-card eligibility only from an actual published context where the learner explicitly understood or recalled that sense. No historical self-ratings are converted to synthetic FSRS reviews. The first real rating initializes the card. An eligible card uses an actual sentence from a published revision, hides the contextual meaning until reveal, then records Again, Hard, Good or Easy. Hard means successful but difficult recall. New cards follow due cards, up to 10 per session. Refresh to see newly due cards; due times are displayed locally. There is no automatic daily cap or notification. Natural story recurrence prioritizes scheduled due senses in reading focus and opt-in AI candidate ranking; reading or binary story feedback alone does not advance a FSRS schedule.
All ratings run in a serializable transaction and record the prior/next card, timestamp, requested rating, and next due date. The request UUID is idempotent, expected version prevents stale writes, and early review or ineligible sense/level is rejected. Database export contains both tables. FSRS stability/difficulty are modeled estimates and the retention target is not an observed individual success rate. Full CI and local browser acceptance are required before release.

## Contextual usage practice
The story homepage now offers up to five senses per practice group, sourced from actual published revisions with explicit understanding or recall feedback. The first task reconstructs a single blank in an original sentence using three distinct choices from the chapter; the server scores exact original wording, not whether another option could be grammatically or semantically plausible. The original sentence and answer are withheld until submission. The second task asks the learner to write one or two English sentences using the same contextual meaning in another everyday situation, with independent/assisted/uncertain self-assessment. Surface matching is only a lexical presence signal and may miss inflection; no grammar or semantic grading is claimed. These are guided written expression exercises, not interactive AI conversations.
The new SenseUsageAttempt table retains the exact sense and revision, answer, choice correctness (nullable for expression), self-assessment and surface presence (nullable for choices). Request UUIDs support idempotent retries; cross-level and ineligible requests are rejected. Queue ranking preserves latest choice errors and expression uncertainty separately. Statistics show choice accuracy and self-assessed independent expression separately. No automatic mastery promotion or FSRS rating is inferred. Export includes the attempts. Each session has a five-item cap, not a daily cap. Unit and database/HTTP integration tests cover source extraction, answer concealment, score, replay and separate FSRS state.

## Chapter-linked roleplay
Migration `20261209060000_story_role_dialogue` seeds 24 curated fictional side scenarios (12 A2, 6 B1, 6 B2), one per existing chapter, with 3 goals each, character, situation, opening and optional chapter target expressions. Topics progress from housing, transport, shopping and friendship to community services, training, interviews and business negotiation. Scenarios unlock when the associated chapter is completed. A session snapshots the actual completed published revision, its preceding choice-dependent opening/recall, the completed choice outcome, and only target senses present in that revision. Missing targets in future revised versions are omitted rather than guessed. Sessions are side simulations, never canonical changes to main story choices or relationships.
The story home includes searchable scenarios, locked/unlocked state, recently saved sessions, provider choice, task objectives, optional target hints, a six-user-turn limit, browser TTS on role messages, and completion reflection. The opening is curated and costs no model call. Each learner turn uses the existing Codex/API provider, actual current transcript and bounded story context; a separate optional AI review costs one additional call. A session can be resumed with persisted turns. Request UUIDs, optimistic versions and a per-session in-flight guard prevent replay or concurrent overwrites. Model failures preserve the last saved session. All user-visible model content is text.
The learner self-checks which goals were achieved and optionally writes a reflection. AI suggestions must have exact quotes from learner messages; the service rejects fabricated quotes and invalid formats. The output is advisory, not a CEFR test or automatic semantic score. Target expression presence is a count of learner turns containing the exact expression; it does not establish correct contextual usage. No raw transcripts are sent until a learner invokes the provider, and review is opt-in. No automatic updates to FSRS, mastery stars, relationships, or story completion are inferred. Voice input, pronunciation assessment, independently authored scenario CMS, and future-chapter scenario authoring remain separate follow-up features.
The migration and sessions are included in data exports. CI tests use deterministic model replies, not actual provider calls. Validate real provider behavior and browser interaction separately.

## Persistent open world
Migration `20261209070000_story_world` adds 16 level-scoped character profiles, 30 authored fictional events and 61 English response choices. The 24 chapter-linked base events plus six conditional follow-ups are separate from canonical story choices and the older standalone life-event/relationship practice. Each level has its own simulated day and optimistic version. Completed chapter revisions unlock encounters; follow-up events can require a particular earlier choice, a simulated-day delay, and accumulated trust. Mutually exclusive branches remain visible as alternate paths when the locked-event filter is enabled. Advance the simulated day only when at least one event awaits a delay; no real-time scheduler or automatic outbound notifications.
Every confirmed response is stored in an immutable per-event decision ledger with the completed published chapter revision and outcome snapshot. UUID retries are idempotent, event IDs are unique in the ledger, and concurrent mutations use a serializable transaction and version check. Relationship trust, closeness, and cooperation are derived from recorded decisions instead of duplicated counters or language grades. Familiarity, friendship and collaboration thresholds are game-design rules. The optional Eva coffee/date event is hidden by default; it involves adult fictional characters, requires prior friendly interactions and an explicit choice, and includes friendly or study-partner alternatives without penalty. No relationship status is inferred from AI outputs. World state, characters, event definitions and decisions are included in backup exports.
New roleplay sessions carry up to four saved fictional world outcomes involving the same character, level and current-or-earlier chapters. An optional, default-off checkbox additionally snapshots the last learner/role exchange from up to two recent completed same-character sessions (bounded search of 30 recent eligible sessions). These excerpts are presented in the UI and sent only on a user-triggered model call with confirmation; they are rehearsal context, not canonical promises or facts. No automatic sharing of unrelated character/level transcripts. Existing sessions keep their original snapshots. The new tests cover branch gating, milestone rules, live database event persistence, day advancement, replay protection and optional memory.
The open world uses authored finite events rather than unlimited autonomous NPCs. New chapters need event authoring; dedicated world CMS, larger event chains, optional date follow-ups, and actual browser/provider acceptance remain follow-up work.

## Virtual life, schedule and economy
Migration `20261209080000_virtual_life` seeds 15 level-specific locations and 24 daily-repeatable activities. Locations unlock using completed chapters; café work begins after A2 chapter 2, and the B2 career centre follows chapter 6. Each level starts with a different fictional housing, occupation, and balance (A2 250, B1 400, B2 800 game NZD). Rent (25/30/45 NZD per elapsed simulated day) and activity prices/wages are fictional game-design parameters, not actual New Zealand costs or financial advice.
Activity decisions share the existing per-level world clock and optimistic version. Each day provides six time units, and each activity can be selected at most once per day. Cash and time are derived from immutable action snapshots, not independent counters. Spending requires sufficient balance; rent can leave a negative balance, and free activities and work remain available. End the day if at least one activity was performed or an existing world follow-up is waiting. The next day resets available time and accrues rent; no real-world scheduling or passive earnings. Existing world events continue to be free narrative choices. Choosing a location filters the authored character events by location; exploration is a place catalog rather than a free-roaming map.
The integrated world dashboard displays housing, occupation, virtual balance, income/expense/rent breakdown, daily schedule, place unlocks, activities, and recent action history. Actions use server-side validation, serializable transactions, idempotent IDs and a shared state version. The export includes the life catalog and ledger. Study activities are simulated time allocation and never increment real learning metrics. Integration tests check initial funds, rent, activity cost/time, day progression, location locks, same-day repetition, idempotence and level isolation. Housing upgrades, job changes, travel routes, editable life activity CMS and richer resource mechanics remain future extensions. Validate the current migration and browser behavior before release.

## Career and life progression
Migration `20261209090000_life_progression` adds 21 authored activities to the existing 24 (45 total): two career paths per level, each with application, interview on a later simulated day, and explicit acceptance, plus one housing upgrade per level. Career eligibility requires completed chapters and specified simulated work/study activity counts. The learner may apply to either or both routes, but acceptance locks the alternative for that level. Successful acceptance changes the wage and work location of subsequent paid shifts; past action snapshots and their amounts are unchanged. Interviews are simulated scheduling steps, with actual English roleplay available separately; they are not scored interviews or employment recommendations.
Housing upgrades require sufficient funds, available time and story progress. Moving costs are recorded in the same immutable ledger; rent changes from the next simulated day and earlier rent is preserved. Housing upgrades are one-time. No separate mutable financial or skill counters are introduced. Game milestones count completed simulated work/study, accepted job and upgraded housing; they do not measure actual language proficiency. All choices use the existing serializable action transaction, idempotent UUID and shared world version. Existing databases retain the previous occupation and rent until an actual choice changes them. The career and life panel displays requirements, stage status, job wage, simulated experience, housing and goal progress. Unit and database/HTTP tests cover eligibility, interview delay, alternate route, wage changes and prospective rent. The catalog is authored and finite; job exit, repeated promotion, downgrade, real interview grading and custom goal editing remain future work.
