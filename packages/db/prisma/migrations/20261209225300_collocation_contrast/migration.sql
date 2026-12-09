ALTER TABLE "WordSenseCollocationQuiz" DROP CONSTRAINT "WordSenseCollocationQuiz_mode_check";
ALTER TABLE "WordSenseCollocationQuiz" ADD COLUMN "options" JSONB NOT NULL DEFAULT '[]'::jsonb, ADD COLUMN "explanation" TEXT, ADD COLUMN "referenceId" TEXT, ADD COLUMN "referenceLabel" TEXT, ADD COLUMN "referenceLevel" TEXT;
ALTER TABLE "WordSenseCollocationQuiz" ADD CONSTRAINT "WordSenseCollocationQuiz_mode_check" CHECK ("mode" IN ('cloze','recall','contrast'));
