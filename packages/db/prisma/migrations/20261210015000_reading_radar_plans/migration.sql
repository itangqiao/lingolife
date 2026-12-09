CREATE TABLE "ReadingRadarPlan" (
 "id" TEXT NOT NULL,
 "documentId" TEXT NOT NULL,
 "bankId" TEXT NOT NULL,
 "contentSha256" TEXT NOT NULL,
 "targets" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 "tokenCount" INTEGER NOT NULL,
 "baselineExactKnown" INTEGER NOT NULL,
 "baselineMappedKnown" INTEGER NOT NULL,
 "projectedGain" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ReadingRadarPlan_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "reading_radar_targets" CHECK (cardinality("targets") BETWEEN 1 AND 50),
 CONSTRAINT "reading_radar_coverage" CHECK ("tokenCount" > 0 AND "baselineExactKnown" >= 0 AND "baselineMappedKnown" >= 0 AND "projectedGain" > 0 AND "baselineExactKnown" + "baselineMappedKnown" + "projectedGain" <= "tokenCount")
);
CREATE INDEX "ReadingRadarPlan_documentId_createdAt_idx" ON "ReadingRadarPlan"("documentId","createdAt");
CREATE INDEX "ReadingRadarPlan_bankId_idx" ON "ReadingRadarPlan"("bankId");
ALTER TABLE "ReadingRadarPlan" ADD CONSTRAINT "ReadingRadarPlan_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ReadingDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReadingRadarPlan" ADD CONSTRAINT "ReadingRadarPlan_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "Bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
