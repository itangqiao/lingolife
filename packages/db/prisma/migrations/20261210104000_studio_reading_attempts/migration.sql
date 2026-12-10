CREATE TABLE "StudioReadingAttempt" (
 "id" TEXT PRIMARY KEY,
 "documentId" TEXT NOT NULL REFERENCES "StudioReadingPublication"("documentId") ON DELETE RESTRICT ON UPDATE CASCADE,
 "answers" INTEGER[] NOT NULL,
 "correct" INTEGER NOT NULL,
 "total" INTEGER NOT NULL,
 "wordCount" INTEGER NOT NULL,
 "activeSeconds" INTEGER,
 "lookupClicks" INTEGER,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("total" BETWEEN 2 AND 12 AND "correct" BETWEEN 0 AND "total" AND cardinality("answers")="total"),
 CHECK ("wordCount">=0),
 CHECK (("activeSeconds" IS NULL AND "lookupClicks" IS NULL) OR ("activeSeconds" IS NOT NULL AND "lookupClicks" IS NOT NULL AND "activeSeconds" BETWEEN 1 AND 14400 AND "lookupClicks" BETWEEN 0 AND 10000))
);
CREATE INDEX "StudioReadingAttempt_documentId_createdAt_idx" ON "StudioReadingAttempt"("documentId","createdAt");
