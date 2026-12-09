BEGIN;
CREATE TABLE "ErrorRetentionAttempt" (
 "id" TEXT PRIMARY KEY, "topicId" TEXT NOT NULL, "questionId" TEXT NOT NULL, "stage" INTEGER NOT NULL,
 "prompt" TEXT NOT NULL, "options" TEXT[] NOT NULL, "answer" INTEGER NOT NULL, "explanation" TEXT NOT NULL, "example" TEXT NOT NULL,
 "selected" INTEGER, "correct" BOOLEAN, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "answeredAt" TIMESTAMP(3),
 CHECK ("stage" IN (1,2)), CHECK ("id"='retention:'||"questionId"),
 CHECK (cardinality("options") BETWEEN 2 AND 3 AND "answer">=0 AND "answer"<cardinality("options")),
 CHECK (("answeredAt" IS NULL AND "selected" IS NULL AND "correct" IS NULL) OR ("answeredAt" IS NOT NULL AND "selected" IS NOT NULL AND "selected">=0 AND "selected"<cardinality("options") AND "correct" IS NOT NULL AND "correct"=("selected"="answer")))
);
CREATE UNIQUE INDEX "ErrorRetentionAttempt_questionId_key" ON "ErrorRetentionAttempt"("questionId");
CREATE UNIQUE INDEX "ErrorRetentionAttempt_topicId_stage_key" ON "ErrorRetentionAttempt"("topicId","stage");
COMMIT;
