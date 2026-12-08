CREATE TABLE "TopicVocabularyAttempt" (
 "id" TEXT PRIMARY KEY,
 "unitId" TEXT NOT NULL,
 "level" TEXT NOT NULL CHECK ("level" IN ('A2','B1','B2')),
 "answers" JSONB NOT NULL,
 "correct" INTEGER NOT NULL CHECK ("correct">=0),
 "total" INTEGER NOT NULL CHECK ("total">0 AND "correct"<="total"),
 "expression" TEXT NOT NULL,
 "selfAssessment" TEXT NOT NULL CHECK ("selfAssessment" IN ('independent','assisted','uncertain')),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "TopicVocabularyAttempt_level_createdAt_idx" ON "TopicVocabularyAttempt"("level","createdAt");
CREATE INDEX "TopicVocabularyAttempt_unitId_createdAt_idx" ON "TopicVocabularyAttempt"("unitId","createdAt");
