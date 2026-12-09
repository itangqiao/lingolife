CREATE TABLE "ExpansionBreadthDecision" (
 "id" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "entityId" TEXT NOT NULL,
 "action" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ExpansionBreadthDecision_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ExpansionBreadthDecision_createdAt_idx" ON "ExpansionBreadthDecision"("createdAt");
CREATE INDEX "ExpansionBreadthDecision_kind_entityId_createdAt_idx" ON "ExpansionBreadthDecision"("kind", "entityId", "createdAt");
