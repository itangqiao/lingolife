CREATE TABLE "WordSenseCollocation" (
  "id" TEXT NOT NULL,
  "senseId" TEXT NOT NULL,
  "senseFingerprint" TEXT NOT NULL,
  "phrase" TEXT NOT NULL,
  "meaning" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "sourceExampleId" TEXT,
  "sourceText" TEXT,
  "archivedAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WordSenseCollocation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WordSenseCollocation_senseId_fkey" FOREIGN KEY ("senseId") REFERENCES "WordSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "WordSenseCollocation_sourceExampleId_fkey" FOREIGN KEY ("sourceExampleId") REFERENCES "WordSenseExample"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "WordSenseCollocation_source_check" CHECK (("sourceExampleId" IS NULL) = ("sourceText" IS NULL)),
  CONSTRAINT "WordSenseCollocation_kind_check" CHECK ("kind" IN ('collocation','fixed','phrasal','pattern')),
  CONSTRAINT "WordSenseCollocation_version_check" CHECK ("version" >= 0)
);
CREATE UNIQUE INDEX "WordSenseCollocation_senseId_senseFingerprint_fingerprint_key" ON "WordSenseCollocation"("senseId","senseFingerprint","fingerprint");
CREATE INDEX "WordSenseCollocation_senseId_archivedAt_idx" ON "WordSenseCollocation"("senseId","archivedAt");
CREATE INDEX "WordSenseCollocation_sourceExampleId_idx" ON "WordSenseCollocation"("sourceExampleId");
