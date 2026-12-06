CREATE TABLE "ReviewSchedule" ("wordId" TEXT NOT NULL, "step" INTEGER NOT NULL DEFAULT 0, "dueAt" TIMESTAMP(3), "reviews" INTEGER NOT NULL DEFAULT 0, CONSTRAINT "ReviewSchedule_pkey" PRIMARY KEY ("wordId"));
CREATE TABLE "PracticeAttempt" ("id" TEXT NOT NULL, "wordId" TEXT NOT NULL, "kind" TEXT NOT NULL, "correct" BOOLEAN NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "PracticeAttempt_pkey" PRIMARY KEY ("id"));
CREATE INDEX "PracticeAttempt_wordId_createdAt_idx" ON "PracticeAttempt"("wordId", "createdAt");
ALTER TABLE "ReviewSchedule" ADD CONSTRAINT "ReviewSchedule_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PracticeAttempt" ADD CONSTRAINT "PracticeAttempt_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
