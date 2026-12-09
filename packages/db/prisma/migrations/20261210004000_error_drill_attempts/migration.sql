BEGIN;
CREATE TABLE "ErrorDrillAttempt" (
 "id" TEXT PRIMARY KEY, "issueId" TEXT NOT NULL REFERENCES "RewriteDiagnosticIssue"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "kind" TEXT NOT NULL, "mode" TEXT NOT NULL, "questionId" TEXT NOT NULL,
 "prompt" TEXT NOT NULL, "options" TEXT[] NOT NULL, "answer" INTEGER NOT NULL, "explanation" TEXT NOT NULL, "example" TEXT NOT NULL,
 "selected" INTEGER, "correct" BOOLEAN, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "answeredAt" TIMESTAMP(3),
 CHECK ("kind" IN ('grammar','collocation','meaning','register','spelling')),
 CHECK ("mode" IN ('recall','transfer-first','transfer-review')),
 CHECK (cardinality("options") BETWEEN 2 AND 3 AND "answer">=0 AND "answer"<cardinality("options")),
 CHECK (("answeredAt" IS NULL AND "selected" IS NULL AND "correct" IS NULL) OR ("answeredAt" IS NOT NULL AND "selected" IS NOT NULL AND "selected">=0 AND "selected"<cardinality("options") AND "correct" IS NOT NULL AND "correct"=("selected"="answer"))),
 CHECK ("mode"<>'transfer-first' OR "id"='first:'||"questionId")
);
CREATE UNIQUE INDEX "ErrorDrillAttempt_first_question_key" ON "ErrorDrillAttempt"("questionId") WHERE "mode"='transfer-first';
CREATE INDEX "ErrorDrillAttempt_issueId_createdAt_idx" ON "ErrorDrillAttempt"("issueId","createdAt");
CREATE INDEX "ErrorDrillAttempt_mode_questionId_answeredAt_idx" ON "ErrorDrillAttempt"("mode","questionId","answeredAt");
COMMIT;
