CREATE TABLE "WordSenseErrorTransfer" (
 "id" TEXT NOT NULL,
 "sourceQuizId" TEXT NOT NULL,
 "ruleId" TEXT NOT NULL,
 "ruleLabel" TEXT NOT NULL,
 "category" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "questionId" TEXT NOT NULL,
 "prompt" TEXT NOT NULL,
 "options" JSONB NOT NULL,
 "answerIndex" INTEGER NOT NULL,
 "explanation" TEXT NOT NULL,
 "sourceCount" INTEGER NOT NULL,
 "selected" INTEGER,
 "correct" BOOLEAN,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "answeredAt" TIMESTAMP(3),
 CONSTRAINT "WordSenseErrorTransfer_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "WordSenseErrorTransfer_sourceQuizId_fkey" FOREIGN KEY ("sourceQuizId") REFERENCES "WordSenseCollocationFeedback"("quizId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "WordSenseErrorTransfer_answer_check" CHECK (("selected" IS NULL AND "correct" IS NULL AND "answeredAt" IS NULL) OR ("selected" IS NOT NULL AND "correct" IS NOT NULL AND "answeredAt" IS NOT NULL)),
 CONSTRAINT "WordSenseErrorTransfer_source_count_check" CHECK ("sourceCount" > 0)
);
CREATE INDEX "WordSenseErrorTransfer_ruleId_answeredAt_idx" ON "WordSenseErrorTransfer"("ruleId","answeredAt");
CREATE INDEX "WordSenseErrorTransfer_sourceQuizId_idx" ON "WordSenseErrorTransfer"("sourceQuizId");
