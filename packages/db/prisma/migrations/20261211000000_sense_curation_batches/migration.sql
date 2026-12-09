CREATE TABLE "SenseCurationBatch" (
 "id" TEXT NOT NULL,
 "bankId" TEXT NOT NULL,
 "bankName" TEXT NOT NULL,
 "submitted" INTEGER NOT NULL,
 "created" INTEGER NOT NULL,
 "duplicates" INTEGER NOT NULL,
 "updatedWords" INTEGER NOT NULL,
 "items" JSONB NOT NULL,
 "partChanges" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "SenseCurationBatch_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "curation_batch_counts" CHECK ("submitted" BETWEEN 1 AND 100 AND "created" >= 0 AND "duplicates" >= 0 AND "created" + "duplicates" = "submitted" AND "updatedWords" BETWEEN 0 AND "submitted")
);
CREATE INDEX "SenseCurationBatch_bankId_createdAt_id_idx" ON "SenseCurationBatch"("bankId","createdAt","id");
CREATE INDEX "SenseCurationBatch_createdAt_id_idx" ON "SenseCurationBatch"("createdAt","id");
