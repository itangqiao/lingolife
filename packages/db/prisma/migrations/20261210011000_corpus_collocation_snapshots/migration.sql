CREATE TABLE "CorpusCollocationSnapshot" (
  "id" TEXT NOT NULL,
  "sourceKey" TEXT NOT NULL,
  "sourceUrl" TEXT NOT NULL,
  "license" TEXT NOT NULL,
  "attribution" TEXT NOT NULL,
  "sourceSha256" TEXT NOT NULL,
  "methodVersion" TEXT NOT NULL,
  "meta" JSONB NOT NULL,
  "headwordCount" INTEGER NOT NULL,
  "groupCount" INTEGER NOT NULL,
  "pairCount" INTEGER NOT NULL,
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CorpusCollocationSnapshot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "collocation_snapshot_counts_positive" CHECK ("headwordCount" > 0 AND "groupCount" >= "headwordCount" AND "pairCount" >= "groupCount")
);
CREATE TABLE "LexemeCorpusCollocation" (
  "snapshotId" TEXT NOT NULL,
  "lexemeKey" TEXT NOT NULL,
  "pos" TEXT NOT NULL,
  "headword" TEXT NOT NULL,
  "frequency" INTEGER NOT NULL,
  "partners" JSONB NOT NULL,
  "digest" TEXT NOT NULL,
  CONSTRAINT "LexemeCorpusCollocation_pkey" PRIMARY KEY ("snapshotId","lexemeKey","pos"),
  CONSTRAINT "collocation_group_frequency_positive" CHECK ("frequency" >= 25)
);
CREATE INDEX "CorpusCollocationSnapshot_sourceKey_importedAt_idx" ON "CorpusCollocationSnapshot"("sourceKey","importedAt");
CREATE INDEX "LexemeCorpusCollocation_lexemeKey_idx" ON "LexemeCorpusCollocation"("lexemeKey");
ALTER TABLE "LexemeCorpusCollocation" ADD CONSTRAINT "LexemeCorpusCollocation_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "CorpusCollocationSnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LexemeCorpusCollocation" ADD CONSTRAINT "LexemeCorpusCollocation_lexemeKey_fkey" FOREIGN KEY ("lexemeKey") REFERENCES "Lexeme"("normalized") ON DELETE RESTRICT ON UPDATE CASCADE;
