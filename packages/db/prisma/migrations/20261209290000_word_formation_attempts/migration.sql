BEGIN;
CREATE TABLE "WordFormationAttempt" (
 "id" TEXT PRIMARY KEY, "questionId" TEXT NOT NULL, "kind" TEXT NOT NULL,
 "prompt" TEXT NOT NULL, "options" TEXT[] NOT NULL, "selected" INTEGER NOT NULL,
 "answer" INTEGER NOT NULL, "correct" BOOLEAN NOT NULL, "base" TEXT NOT NULL, "derived" TEXT NOT NULL,
 "breakdown" TEXT NOT NULL, "note" TEXT NOT NULL, "example" TEXT NOT NULL, "translation" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("kind" IN ('prefix','suffix')),
 CHECK (cardinality("options")=3 AND "selected" BETWEEN 0 AND 2 AND "answer" BETWEEN 0 AND 2),
 CHECK ("correct" = ("selected"="answer"))
);
CREATE INDEX "WordFormationAttempt_kind_createdAt_idx" ON "WordFormationAttempt"("kind","createdAt");
CREATE INDEX "WordFormationAttempt_questionId_createdAt_idx" ON "WordFormationAttempt"("questionId","createdAt");
COMMIT;
