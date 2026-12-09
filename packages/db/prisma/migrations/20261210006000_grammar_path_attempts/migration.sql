BEGIN;
CREATE TABLE "GrammarPathAttempt" (
 "id" TEXT PRIMARY KEY, "courseId" TEXT NOT NULL, "questionId" TEXT NOT NULL, "level" TEXT NOT NULL, "prompt" TEXT NOT NULL,
 "options" TEXT[] NOT NULL, "answer" INTEGER NOT NULL, "selected" INTEGER NOT NULL, "correct" BOOLEAN NOT NULL, "explanation" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("level" IN ('A1','A2','B1','B2','C1')),
 CHECK (cardinality("options")=3 AND "answer" BETWEEN 0 AND 2 AND "selected" BETWEEN 0 AND 2),
 CHECK ("correct"=("selected"="answer"))
);
CREATE INDEX "GrammarPathAttempt_questionId_createdAt_idx" ON "GrammarPathAttempt"("questionId","createdAt");
CREATE INDEX "GrammarPathAttempt_courseId_createdAt_idx" ON "GrammarPathAttempt"("courseId","createdAt");
COMMIT;
