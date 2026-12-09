BEGIN;
CREATE TABLE "IntensiveDictationAttempt" (
 "id" TEXT PRIMARY KEY, "lessonId" TEXT NOT NULL REFERENCES "StoryListeningLesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "revisionId" TEXT NOT NULL, "level" TEXT NOT NULL, "turnIndex" INTEGER NOT NULL, "speaker" TEXT NOT NULL,
 "reference" TEXT NOT NULL, "response" TEXT NOT NULL, "locale" TEXT NOT NULL,
 "matches" INTEGER NOT NULL, "missing" INTEGER NOT NULL, "extra" INTEGER NOT NULL, "substitutions" INTEGER NOT NULL, "expectedCount" INTEGER NOT NULL, "errors" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("level" IN ('A2','B1','B2')), CHECK ("locale" IN ('en-US','en-GB')),
 CHECK ("turnIndex" >= 0 AND "turnIndex" <= 999 AND "expectedCount" BETWEEN 1 AND 200),
 CHECK ("matches" >= 0 AND "missing" >= 0 AND "extra" >= 0 AND "substitutions" >= 0),
 CHECK ("matches"+"missing"+"substitutions"="expectedCount" AND "errors"="missing"+"extra"+"substitutions")
);
CREATE INDEX "IntensiveDictationAttempt_lessonId_turnIndex_createdAt_idx" ON "IntensiveDictationAttempt"("lessonId","turnIndex","createdAt");
CREATE INDEX "IntensiveDictationAttempt_level_createdAt_idx" ON "IntensiveDictationAttempt"("level","createdAt");
COMMIT;
