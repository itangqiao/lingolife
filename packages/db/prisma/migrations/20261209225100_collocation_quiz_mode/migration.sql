ALTER TABLE "WordSenseCollocationQuiz" ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'cloze';
ALTER TABLE "WordSenseCollocationQuiz" ADD CONSTRAINT "WordSenseCollocationQuiz_mode_check" CHECK ("mode" IN ('cloze','recall'));
CREATE INDEX "WordSenseCollocationQuiz_collocationId_mode_answeredAt_idx" ON "WordSenseCollocationQuiz"("collocationId","mode","answeredAt");
