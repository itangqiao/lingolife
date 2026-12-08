BEGIN;
CREATE TABLE "SenseReviewCard" ("senseId" TEXT NOT NULL REFERENCES "LexemeSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE,"level" TEXT NOT NULL,"card" JSONB NOT NULL,"dueAt" TIMESTAMP(3) NOT NULL,"version" INTEGER NOT NULL DEFAULT 0,PRIMARY KEY ("senseId","level"));
CREATE INDEX "SenseReviewCard_level_dueAt_idx" ON "SenseReviewCard"("level","dueAt");
CREATE TABLE "SenseReviewLog" ("id" TEXT PRIMARY KEY,"senseId" TEXT NOT NULL,"level" TEXT NOT NULL,"rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 4),"reviewedAt" TIMESTAMP(3) NOT NULL,"previousVersion" INTEGER NOT NULL,"nextDueAt" TIMESTAMP(3) NOT NULL,"previousCard" JSONB NOT NULL,"nextCard" JSONB NOT NULL,"source" TEXT NOT NULL,FOREIGN KEY ("senseId","level") REFERENCES "SenseReviewCard"("senseId","level") ON DELETE RESTRICT ON UPDATE CASCADE);
CREATE INDEX "SenseReviewLog_senseId_level_reviewedAt_idx" ON "SenseReviewLog"("senseId","level","reviewedAt");
COMMIT;
