CREATE TABLE "StudioProductionTask" (
 "id" TEXT NOT NULL,
 "snapshot" JSONB NOT NULL,
 "state" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "note" TEXT NOT NULL DEFAULT '',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "StudioProductionTask_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudioProductionTask_state_check" CHECK ("state" IN ('planned','in-progress','done','deferred')),
 CONSTRAINT "StudioProductionTask_version_check" CHECK ("version" > 0)
);
CREATE INDEX "StudioProductionTask_state_updatedAt_idx" ON "StudioProductionTask"("state","updatedAt");
