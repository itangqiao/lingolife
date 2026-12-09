CREATE TABLE "WordSenseExample" (
 "id" TEXT NOT NULL,
 "senseId" TEXT NOT NULL,
 "senseFingerprint" TEXT NOT NULL,
 "text" TEXT NOT NULL,
 "textHash" TEXT NOT NULL,
 "sourceKind" TEXT NOT NULL,
 "sourceId" TEXT,
 "sourceLabel" TEXT,
 "sourceLocation" TEXT,
 "sourceLevel" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "WordSenseExample_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "WordSenseExample_source_check" CHECK (
  ("sourceKind" IN ('manual','legacy') AND "sourceId" IS NULL AND "sourceLabel" IS NULL AND "sourceLocation" IS NULL AND "sourceLevel" IS NULL)
  OR ("sourceKind" IN ('story','reading') AND "sourceId" IS NOT NULL AND "sourceLabel" IS NOT NULL AND "sourceLocation" IS NOT NULL AND "sourceLevel" IS NOT NULL)
 )
);
CREATE UNIQUE INDEX "WordSenseExample_senseId_senseFingerprint_textHash_key" ON "WordSenseExample"("senseId", "senseFingerprint", "textHash");
CREATE INDEX "WordSenseExample_senseId_createdAt_idx" ON "WordSenseExample"("senseId","createdAt");
ALTER TABLE "WordSenseExample" ADD CONSTRAINT "WordSenseExample_senseId_fkey" FOREIGN KEY ("senseId") REFERENCES "WordSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
INSERT INTO "WordSenseExample" ("id","senseId","senseFingerprint","text","textHash","sourceKind")
SELECT 'legacy:' || "id", "id", "fingerprint", "example", md5("example"), 'legacy' FROM "WordSense" WHERE btrim("example") <> '';
