CREATE TABLE "KnownVocabularyImport" (
 "id" TEXT NOT NULL,
 "sourceName" TEXT NOT NULL,
 "itemCount" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "KnownVocabularyImport_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "known_import_count_positive" CHECK ("itemCount" > 0)
);
CREATE TABLE "KnownVocabularyImportEntry" (
 "importId" TEXT NOT NULL,
 "wordId" TEXT NOT NULL,
 "normalized" TEXT NOT NULL,
 "before" "Mastery",
 "after" "Mastery" NOT NULL,
 CONSTRAINT "KnownVocabularyImportEntry_pkey" PRIMARY KEY ("importId","wordId"),
 CONSTRAINT "known_import_mastery" CHECK ("after" <> 'NEW')
);
CREATE INDEX "KnownVocabularyImportEntry_wordId_idx" ON "KnownVocabularyImportEntry"("wordId");
ALTER TABLE "KnownVocabularyImportEntry" ADD CONSTRAINT "KnownVocabularyImportEntry_importId_fkey" FOREIGN KEY ("importId") REFERENCES "KnownVocabularyImport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KnownVocabularyImportEntry" ADD CONSTRAINT "KnownVocabularyImportEntry_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "ReadingLabSession" (
 "id" TEXT NOT NULL,
 "passageId" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "strategy" TEXT NOT NULL DEFAULT 'full',
 "passageDigest" TEXT NOT NULL,
 "tokenCount" INTEGER NOT NULL,
 "exactKnown" INTEGER NOT NULL,
 "mappedKnown" INTEGER NOT NULL,
 "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "finishedAt" TIMESTAMP(3),
 "readingSeconds" INTEGER,
 "answers" JSONB,
 "correct" INTEGER,
 "total" INTEGER,
 "lookups" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 "captures" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 CONSTRAINT "ReadingLabSession_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "reading_lab_strategy_valid" CHECK ("strategy" IN ('full','skim','scan')),
 CONSTRAINT "reading_lab_coverage_valid" CHECK ("tokenCount" > 0 AND "exactKnown" >= 0 AND "mappedKnown" >= 0 AND "exactKnown" + "mappedKnown" <= "tokenCount"),
 CONSTRAINT "reading_lab_result_valid" CHECK (("finishedAt" IS NULL AND "readingSeconds" IS NULL AND "answers" IS NULL AND "correct" IS NULL AND "total" IS NULL) OR ("finishedAt" IS NOT NULL AND "readingSeconds" > 0 AND "correct" >= 0 AND "total" > 0 AND "correct" <= "total" AND "answers" IS NOT NULL))
);
CREATE INDEX "ReadingLabSession_startedAt_idx" ON "ReadingLabSession"("startedAt");
CREATE INDEX "ReadingLabSession_passageId_finishedAt_idx" ON "ReadingLabSession"("passageId","finishedAt");
