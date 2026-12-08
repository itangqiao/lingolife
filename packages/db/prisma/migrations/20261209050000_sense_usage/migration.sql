CREATE TABLE "SenseUsageAttempt" (
 "id" TEXT PRIMARY KEY, "level" TEXT NOT NULL, "senseId" TEXT NOT NULL REFERENCES "LexemeSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "revisionId" TEXT NOT NULL REFERENCES "StoryRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "kind" TEXT NOT NULL, "answer" TEXT NOT NULL, "correct" BOOLEAN, "selfAssessment" TEXT, "targetPresent" BOOLEAN,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK (("kind"='choice' AND "correct" IS NOT NULL AND "selfAssessment" IS NULL AND "targetPresent" IS NULL)
 OR ("kind"='expression' AND "correct" IS NULL AND "selfAssessment" IN ('independent','assisted','uncertain') AND "targetPresent" IS NOT NULL))
);
CREATE INDEX "SenseUsageAttempt_level_senseId_createdAt_idx" ON "SenseUsageAttempt"("level","senseId","createdAt");
CREATE INDEX "SenseUsageAttempt_revisionId_idx" ON "SenseUsageAttempt"("revisionId");
