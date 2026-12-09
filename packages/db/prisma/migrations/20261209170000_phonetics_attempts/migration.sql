BEGIN;
CREATE TABLE "PhoneticsAttempt" (
  "id" TEXT PRIMARY KEY, "questionId" TEXT NOT NULL, "kind" TEXT NOT NULL,
  "word" TEXT NOT NULL, "options" TEXT[] NOT NULL,
  "selected" INTEGER NOT NULL, "answer" INTEGER NOT NULL, "correct" BOOLEAN NOT NULL,
  "explanation" TEXT NOT NULL, "locale" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("kind" IN ('minimal-pair','syllables','stress')),
  CHECK ("locale" IN ('en-US','en-GB')),
  CHECK ("selected" >= 0 AND "answer" >= 0 AND "selected" < cardinality("options") AND "answer" < cardinality("options")),
  CHECK ("correct" = ("selected" = "answer"))
);
CREATE INDEX "PhoneticsAttempt_kind_createdAt_idx" ON "PhoneticsAttempt"("kind","createdAt");
COMMIT;
