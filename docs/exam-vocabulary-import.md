# IELTS / graduate-exam vocabulary import

Use only word-list files you are authorized to use locally. The export repository describes the exported word-list data as learning-only, with commercial use prohibited; its MIT notice does not grant rights to third-party book or application content. No third-party word list, definition, translation, or book text is committed by this change.

## Source files

Open [the supplied source catalog](https://github.com/busiyiworld/maimemo-export/blob/main/词库.md) and save the original **仅单词** TXT bytes, without renaming or re-encoding, in a local directory outside this repository. The importer pins the Git blob checksum and counts of each file.

- 2025你还在背考研英语单词吗.txt
- 2025考研英语词汇的逻辑.txt
- 2025考研英语词汇红宝书.txt
- 7天搞定雅思高频核心词.txt
- 剑桥雅思阅读考点词真经 考点词.txt
- 鸭圈雅思核心词2.0.txt

The exported catalog is a secondary source, not publisher-certified exam data. Read the applicable rights and terms before downloading or importing.

## Preview and import

After installing dependencies and generating the Prisma client, run from the project root with an **absolute directory path**:

```sh
npm run exam:import -w @lingolife/api -- /absolute/path/to/wordlists
npm run exam:import -w @lingolife/api -- /absolute/path/to/wordlists --apply
```

The first command only reads files and prints provenance, counts and overlap; it does not connect to a database. The second explicitly applies the plan to the configured local database. Back up the database first. All six original files must pass checksum and count validation before any writes. The database transaction inserts missing personal words and shared lexemes, preserves existing meanings, mastery, schedules and bank selection, and creates versioned source banks plus four derived banks. Existing snapshot banks with unexpected extra memberships cause rollback instead of deletion. Re-running the same snapshot does not duplicate words or memberships.

Expected counts for the pinned lists: 10,416 distinct words/phrases; 7,926 graduate exam union; 5,791 IELTS union; 3,301 cross-exam intersection; 4,565 graduate multi-source; 678 IELTS multi-source; 586 multi-source on both sides. A word is counted at most once per source. Exact normalized spelling preserves phrases and does not merge inflections or infer senses. A source's inclusion is evidence of textbook selection only, not an actual exam-frequency count or CEFR grade.

New words initially have empty definitions; avoid activating these banks for meaning-based quizzes until the necessary senses and contextual explanations are curated. The importer does not change the current active bank, invent meanings, certify CEFR, create learning evidence or mark mastery. Source banks store snapshot checksums in names; the console report carries source URLs and complete counts. No new schema migration is required. This is a local personal-use workflow; automatic reading selection, precise sense mapping, frequency corpora and collocation coverage are separate follow-up work.

Unit tests cover parsing, duplicate source votes and checksum failure. The isolated CI PostgreSQL test uses synthetic data to verify re-import and preservation of existing learner state. Never run that integration test against personal data.

## Source tags

The UI builds the tag index from all actual bank-word memberships, so both IELTS and graduate-exam labels and every contributing bank can appear on the same personal word. Source names are shortened for display; original versioned names remain in the database and tooltip. Source labels are a bank-membership indicator, not independent authentication of a manually named bank, contextual meaning, CEFR or actual exam frequency. The personal vocabulary list supports IELTS, graduate exam, their intersection and individual-bank filters. Source labels appear in personal words, target banks, imported reading cards, linked main-story words, and practice (after answering spelling/listening questions). The personal and target-bank lists render at most 100 words per page. Unlinked story senses do not inherit tags by guesswork.

## Definition readiness and priority

Existing banks with explicit IELTS/雅思 or 考研 prefixes also receive the corresponding declared exam tag, while the original bank names remain visible. This is user-declared classification, not publisher verification. My Vocabulary supports filtering missing/available glosses and ranks double-side core membership first, then cross-exam overlap and distinct recognized source titles. These priorities reflect collection membership only. Home and Practice count only words with nonblank glosses as ready for word-level recall; choice, meaning and review attempts without glosses are rejected by the API before saving. Listening and spelling evidence can still be recorded through listening mode. Existing history is retained. A nonblank gloss is a minimum readiness check, not a guarantee of linguistic quality or sense mastery.
