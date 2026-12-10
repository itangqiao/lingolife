CREATE TABLE "StudioBatchPlan" (
 "id" TEXT PRIMARY KEY,
 "title" TEXT NOT NULL,
 "provider" TEXT NOT NULL,
 "mode" TEXT NOT NULL,
 "digest" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StudioBatchPlan_createdAt_idx" ON "StudioBatchPlan"("createdAt");
CREATE TABLE "StudioBatchTask" (
 "id" TEXT PRIMARY KEY,
 "planId" TEXT NOT NULL REFERENCES "StudioBatchPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "ordinal" INTEGER NOT NULL,
 "level" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "prompt" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending','running','failed','succeeded')),
 "attempts" INTEGER NOT NULL DEFAULT 0 CHECK ("attempts" BETWEEN 0 AND 5),
 "result" TEXT,
 "error" TEXT,
 "startedAt" TIMESTAMP(3),
 "completedAt" TIMESTAMP(3)
);
CREATE UNIQUE INDEX "StudioBatchTask_planId_ordinal_key" ON "StudioBatchTask"("planId","ordinal");
