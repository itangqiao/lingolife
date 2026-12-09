BEGIN;
CREATE TABLE "WordFormationTransferAttempt" (
 "id" TEXT PRIMARY KEY, "questionId" TEXT NOT NULL, "lessonId" TEXT NOT NULL, "kind" TEXT NOT NULL,
 "firstExposure" BOOLEAN NOT NULL, "base" TEXT NOT NULL, "expected" TEXT NOT NULL, "part" TEXT NOT NULL,
 "prompt" TEXT NOT NULL, "hint" TEXT NOT NULL, "note" TEXT NOT NULL, "example" TEXT NOT NULL, "translation" TEXT NOT NULL,
 "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "answeredAt" TIMESTAMP(3), "response" TEXT, "correct" BOOLEAN,
 CHECK ("kind" IN ('prefix','suffix')),
 CHECK (("answeredAt" IS NULL AND "response" IS NULL AND "correct" IS NULL) OR ("answeredAt" IS NOT NULL AND "response" IS NOT NULL AND "correct" IS NOT NULL AND "correct" = ("response" = "expected"))),
 CHECK (NOT "firstExposure" OR "id" = 'first:' || "questionId")
);
CREATE UNIQUE INDEX "WordFormationTransferAttempt_first_question_key" ON "WordFormationTransferAttempt"("questionId") WHERE "firstExposure";
CREATE INDEX "WordFormationTransferAttempt_questionId_issuedAt_idx" ON "WordFormationTransferAttempt"("questionId","issuedAt");
CREATE INDEX "WordFormationTransferAttempt_firstExposure_answeredAt_idx" ON "WordFormationTransferAttempt"("firstExposure","answeredAt");
COMMIT;
