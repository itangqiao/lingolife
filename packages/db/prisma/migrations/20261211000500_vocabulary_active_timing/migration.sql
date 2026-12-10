ALTER TABLE "PracticeAttempt" ADD COLUMN "activeMillis" INTEGER;
ALTER TABLE "PracticeAttempt" ADD CONSTRAINT "PracticeAttempt_activeMillis_check" CHECK ("activeMillis" IS NULL OR (kind='review' AND "activeMillis" BETWEEN 1000 AND 3600000));
ALTER TABLE "WordBreadthDecision" ADD COLUMN "activeMillis" INTEGER;
ALTER TABLE "WordBreadthDecision" ADD CONSTRAINT "WordBreadthDecision_activeMillis_check" CHECK ("activeMillis" IS NULL OR (action IN ('known','later') AND "activeMillis" BETWEEN 1000 AND 3600000));
