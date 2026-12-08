CREATE TABLE "WordSenseQuiz" (
  "id" TEXT NOT NULL,
  "senseId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "wordText" TEXT NOT NULL,
  "part" TEXT NOT NULL,
  "meaning" TEXT NOT NULL,
  "example" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "options" JSONB NOT NULL,
  "answer" TEXT NOT NULL,
  "response" TEXT,
  "correct" BOOLEAN,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "answeredAt" TIMESTAMP(3),
  CONSTRAINT "WordSenseQuiz_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WordSenseQuiz_kind_check" CHECK ("kind" IN ('meaning','blank')),
  CONSTRAINT "WordSenseQuiz_answer_state_check" CHECK (
    ("response" IS NULL AND "correct" IS NULL AND "answeredAt" IS NULL)
    OR ("response" IS NOT NULL AND "correct" IS NOT NULL AND "answeredAt" IS NOT NULL)
  )
);
CREATE INDEX "WordSenseQuiz_senseId_kind_answeredAt_idx" ON "WordSenseQuiz"("senseId", "kind", "answeredAt");
ALTER TABLE "WordSenseQuiz" ADD CONSTRAINT "WordSenseQuiz_senseId_fkey" FOREIGN KEY ("senseId") REFERENCES "WordSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
