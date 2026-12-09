BEGIN;
CREATE TABLE "SemanticContrastAttempt" (
 "id" TEXT PRIMARY KEY, "questionId" TEXT NOT NULL, "groupId" TEXT NOT NULL,
 "prompt" TEXT NOT NULL, "hint" TEXT NOT NULL, "options" TEXT[] NOT NULL,
 "selected" INTEGER NOT NULL, "answer" INTEGER NOT NULL, "correct" BOOLEAN NOT NULL,
 "expected" TEXT NOT NULL, "explanation" TEXT NOT NULL, "example" TEXT NOT NULL, "translation" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK (cardinality("options") BETWEEN 2 AND 4 AND "selected" >= 0 AND "selected" < cardinality("options") AND "answer" >= 0 AND "answer" < cardinality("options")),
 CHECK ("correct" = ("selected" = "answer")),
 CHECK ("expected" = "options"["answer"+1])
);
CREATE INDEX "SemanticContrastAttempt_groupId_createdAt_idx" ON "SemanticContrastAttempt"("groupId","createdAt");
CREATE INDEX "SemanticContrastAttempt_questionId_createdAt_idx" ON "SemanticContrastAttempt"("questionId","createdAt");
COMMIT;
