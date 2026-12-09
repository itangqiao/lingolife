BEGIN;
ALTER TABLE "SentenceStructureAttempt" ADD COLUMN "durationMs" INTEGER;
ALTER TABLE "SentenceStructureAttempt" ADD CONSTRAINT "SentenceStructureAttempt_durationMs_check" CHECK ("durationMs" IS NULL OR ("durationMs" BETWEEN 1 AND 1800000));
COMMIT;
