CREATE TABLE "VocabularyEncounter" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VocabularyEncounter_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "VocabularyEncounter_wordId_createdAt_idx" ON "VocabularyEncounter"("wordId", "createdAt");
CREATE INDEX "VocabularyEncounter_kind_idx" ON "VocabularyEncounter"("kind");
ALTER TABLE "VocabularyEncounter" ADD CONSTRAINT "VocabularyEncounter_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
