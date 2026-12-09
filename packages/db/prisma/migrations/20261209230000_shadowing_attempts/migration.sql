BEGIN;
CREATE TABLE "ShadowingAttempt" (
  "id" TEXT PRIMARY KEY, "lessonId" TEXT NOT NULL, "level" TEXT NOT NULL, "text" TEXT NOT NULL,
  "locale" TEXT NOT NULL, "durationMs" INTEGER NOT NULL, "rating" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("level" IN ('A2','B1','B2')),
  CHECK ("locale" IN ('en-US','en-GB')),
  CHECK ("durationMs" BETWEEN 500 AND 45000),
  CHECK ("rating" IN ('retry','mostly','comfortable'))
);
CREATE INDEX "ShadowingAttempt_level_createdAt_idx" ON "ShadowingAttempt"("level","createdAt");
CREATE INDEX "ShadowingAttempt_lessonId_idx" ON "ShadowingAttempt"("lessonId");
COMMIT;
