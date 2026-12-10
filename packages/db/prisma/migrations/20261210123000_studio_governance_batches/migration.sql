CREATE TABLE "StudioGovernanceBatch" (
 "id" TEXT NOT NULL,
 "token" TEXT NOT NULL,
 "action" TEXT NOT NULL,
 "plan" JSONB NOT NULL,
 "results" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioGovernanceBatch_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudioGovernanceBatch_action_check" CHECK ("action" IN ('assign-bank','archive-history','restore-history'))
);
CREATE UNIQUE INDEX "StudioGovernanceBatch_token_key" ON "StudioGovernanceBatch"("token");
CREATE INDEX "StudioGovernanceBatch_createdAt_idx" ON "StudioGovernanceBatch"("createdAt");
