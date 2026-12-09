ALTER TABLE "WordSenseCollocation" ADD COLUMN "mastery" "Mastery" NOT NULL DEFAULT 'NEW';
ALTER TABLE "WordSenseCollocation" ADD COLUMN "corpusEvidence" JSONB;
CREATE TABLE "DictionaryImportSnapshot" (
 "id" TEXT NOT NULL,
 "sourceUrl" TEXT NOT NULL,
 "license" TEXT NOT NULL,
 "attribution" TEXT NOT NULL,
 "sourceSha256" TEXT NOT NULL,
 "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "DictionaryImportSnapshot_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DictionaryEntryReference" (
 "snapshotId" TEXT NOT NULL,
 "normalized" TEXT NOT NULL,
 "headword" TEXT NOT NULL,
 "translation" TEXT NOT NULL,
 "definition" TEXT NOT NULL,
 "phonetic" TEXT NOT NULL,
 "part" TEXT NOT NULL,
 "exchange" TEXT NOT NULL,
 "sourcePos" TEXT NOT NULL,
 "filledFields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 CONSTRAINT "DictionaryEntryReference_pkey" PRIMARY KEY ("snapshotId","normalized")
);
CREATE INDEX "DictionaryEntryReference_normalized_idx" ON "DictionaryEntryReference"("normalized");
ALTER TABLE "DictionaryEntryReference" ADD CONSTRAINT "DictionaryEntryReference_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "DictionaryImportSnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
