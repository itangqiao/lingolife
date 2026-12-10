CREATE TABLE "ReadingQueuePlan" (
  "id" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "activeKey" TEXT,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "snapshot" JSONB NOT NULL,
  "archivedAt" TIMESTAMP(3),
  "archivedEvidence" JSONB,
  CONSTRAINT "ReadingQueuePlan_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReadingQueuePlan_state_check" CHECK (
    ("activeKey" IS NOT NULL AND "activeKey" = 'active' AND "archivedAt" IS NULL AND "archivedEvidence" IS NULL)
    OR ("activeKey" IS NULL AND "archivedAt" IS NOT NULL AND "archivedEvidence" IS NOT NULL)
  ),
  CONSTRAINT "ReadingQueuePlan_revision_check" CHECK ("revision" >= 0)
);
CREATE UNIQUE INDEX "ReadingQueuePlan_activeKey_key" ON "ReadingQueuePlan"("activeKey");
CREATE INDEX "ReadingQueuePlan_archivedAt_id_idx" ON "ReadingQueuePlan"("archivedAt","id");
