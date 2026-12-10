CREATE TABLE "StudioRepairBatch" (
 "id" TEXT NOT NULL,
 "token" TEXT NOT NULL,
 "plan" JSONB NOT NULL,
 "results" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioRepairBatch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StudioRepairBatch_token_key" ON "StudioRepairBatch"("token");
CREATE INDEX "StudioRepairBatch_createdAt_idx" ON "StudioRepairBatch"("createdAt");
