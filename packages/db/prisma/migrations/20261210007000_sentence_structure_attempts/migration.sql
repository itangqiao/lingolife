BEGIN;
CREATE TABLE "SentenceStructureAttempt" (
 "id" TEXT PRIMARY KEY, "lessonId" TEXT NOT NULL, "level" TEXT NOT NULL, "questionId" TEXT NOT NULL,
 "sentence" TEXT NOT NULL, "prompt" TEXT NOT NULL, "options" TEXT[] NOT NULL, "selected" INTEGER NOT NULL, "answer" INTEGER NOT NULL,
 "correct" BOOLEAN NOT NULL, "explanation" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("level" IN ('A2','B1','B2','C1')),
 CHECK (cardinality("options")=3 AND "answer" BETWEEN 0 AND 2 AND "selected" BETWEEN 0 AND 2),
 CHECK ("correct"=("selected"="answer"))
);
CREATE INDEX "SentenceStructureAttempt_questionId_createdAt_idx" ON "SentenceStructureAttempt"("questionId","createdAt");
CREATE INDEX "SentenceStructureAttempt_lessonId_createdAt_idx" ON "SentenceStructureAttempt"("lessonId","createdAt");
COMMIT;
