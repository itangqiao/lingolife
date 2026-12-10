ALTER TABLE "VocabularyEncounter" ADD COLUMN "readingDocumentId" TEXT, ADD COLUMN "readingBaselineMastery" "Mastery", ADD COLUMN "readingBaselineHasMeaning" BOOLEAN;
CREATE INDEX "VocabularyEncounter_readingDocumentId_createdAt_idx" ON "VocabularyEncounter"("readingDocumentId", "createdAt");
