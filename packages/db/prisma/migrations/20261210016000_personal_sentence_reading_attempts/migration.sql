BEGIN;
CREATE TABLE "PersonalSentenceReadingAttempt" (
 "id" TEXT PRIMARY KEY,
 "analysisId" TEXT NOT NULL REFERENCES "PersonalSentenceAnalysis"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "rating" TEXT NOT NULL,
 "focus" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK (("rating"='comfortable' AND "focus"='none') OR ("rating" IN ('retry','partial') AND "focus" IN ('core','modifiers','meaning')))
);
CREATE INDEX "PersonalSentenceReadingAttempt_analysisId_createdAt_idx" ON "PersonalSentenceReadingAttempt"("analysisId","createdAt");
COMMIT;
