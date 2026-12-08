CREATE TABLE "LifeEventAttempt" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "level" TEXT NOT NULL,
  "choice" INTEGER NOT NULL,
  "correct" BOOLEAN NOT NULL,
  "answer" TEXT NOT NULL,
  "mode" TEXT NOT NULL,
  "transcriptShown" BOOLEAN NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LifeEventAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LifeEventAttempt_level_createdAt_idx" ON "LifeEventAttempt"("level", "createdAt");
CREATE INDEX "LifeEventAttempt_eventId_createdAt_idx" ON "LifeEventAttempt"("eventId", "createdAt");
