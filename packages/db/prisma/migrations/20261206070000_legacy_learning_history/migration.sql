CREATE TABLE "LegacyLearningHistory" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "backupId" TEXT NOT NULL,
  "practiceCompleted" INTEGER NOT NULL DEFAULT 0,
  "practiceCorrect" INTEGER NOT NULL DEFAULT 0,
  "chatCount" INTEGER NOT NULL DEFAULT 0,
  "mistakes" JSONB NOT NULL,
  "daily" JSONB NOT NULL,
  "restoredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LegacyLearningHistory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LegacyLearningHistory_backupId_key" ON "LegacyLearningHistory"("backupId");
