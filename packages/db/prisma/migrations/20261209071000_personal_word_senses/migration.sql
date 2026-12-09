CREATE TABLE "WordSense" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "part" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "example" TEXT NOT NULL DEFAULT '',
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WordSense_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WordSense_wordId_fingerprint_key" ON "WordSense"("wordId", "fingerprint");
CREATE INDEX "WordSense_wordId_archivedAt_idx" ON "WordSense"("wordId", "archivedAt");
ALTER TABLE "WordSense" ADD CONSTRAINT "WordSense_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
