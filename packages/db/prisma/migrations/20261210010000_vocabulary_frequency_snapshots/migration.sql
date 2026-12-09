CREATE TABLE "VocabularyFrequencySnapshot" (
    "id" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "license" TEXT NOT NULL,
    "attribution" TEXT NOT NULL,
    "sourceSha256" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "methodVersion" TEXT NOT NULL,
    "sourceRows" INTEGER NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VocabularyFrequencySnapshot_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "frequency_snapshot_rows_positive" CHECK ("sourceRows" > 0)
);
CREATE TABLE "LexemeFrequency" (
    "snapshotId" TEXT NOT NULL,
    "lexemeKey" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "count" INTEGER NOT NULL,
    "perMillion" DOUBLE PRECISION NOT NULL,
    "details" JSONB NOT NULL,
    CONSTRAINT "LexemeFrequency_pkey" PRIMARY KEY ("snapshotId","lexemeKey"),
    CONSTRAINT "frequency_rank_positive" CHECK ("rank" > 0),
    CONSTRAINT "frequency_count_positive" CHECK ("count" > 0),
    CONSTRAINT "frequency_per_million_valid" CHECK ("perMillion" >= 0 AND "perMillion" <= 1000000)
);
CREATE INDEX "VocabularyFrequencySnapshot_sourceKey_importedAt_idx" ON "VocabularyFrequencySnapshot"("sourceKey","importedAt");
CREATE UNIQUE INDEX "LexemeFrequency_snapshotId_rank_key" ON "LexemeFrequency"("snapshotId","rank");
CREATE INDEX "LexemeFrequency_lexemeKey_idx" ON "LexemeFrequency"("lexemeKey");
ALTER TABLE "LexemeFrequency" ADD CONSTRAINT "LexemeFrequency_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "VocabularyFrequencySnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LexemeFrequency" ADD CONSTRAINT "LexemeFrequency_lexemeKey_fkey" FOREIGN KEY ("lexemeKey") REFERENCES "Lexeme"("normalized") ON DELETE RESTRICT ON UPDATE CASCADE;
