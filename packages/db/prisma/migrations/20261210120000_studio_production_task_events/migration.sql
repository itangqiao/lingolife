CREATE TABLE "StudioProductionTaskEvent" (
 "id" TEXT NOT NULL,
 "taskId" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "fromState" TEXT,
 "toState" TEXT NOT NULL,
 "note" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioProductionTaskEvent_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudioProductionTaskEvent_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "StudioProductionTask"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "StudioProductionTaskEvent_version_check" CHECK ("version" > 0),
 CONSTRAINT "StudioProductionTaskEvent_from_check" CHECK ("fromState" IS NULL OR "fromState" IN ('planned','in-progress','done','deferred')),
 CONSTRAINT "StudioProductionTaskEvent_to_check" CHECK ("toState" IN ('planned','in-progress','done','deferred')),
 CONSTRAINT "StudioProductionTaskEvent_adopt_check" CHECK (("fromState" IS NULL AND "version"=1 AND "toState"='planned') OR ("fromState" IS NOT NULL AND "version">1 AND "fromState"<>"toState"))
);
CREATE UNIQUE INDEX "StudioProductionTaskEvent_taskId_version_key" ON "StudioProductionTaskEvent"("taskId","version");
CREATE INDEX "StudioProductionTaskEvent_createdAt_idx" ON "StudioProductionTaskEvent"("createdAt");
-- Older tasks lack a reliable transition timeline. Do not fabricate events.
