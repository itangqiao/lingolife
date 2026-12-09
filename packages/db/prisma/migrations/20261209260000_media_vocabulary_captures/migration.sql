BEGIN;
CREATE TABLE "MediaVocabularyCapture" (
 "id" TEXT PRIMARY KEY, "wordId" TEXT NOT NULL REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "surface" TEXT NOT NULL, "context" TEXT NOT NULL, "title" TEXT NOT NULL, "subtitleName" TEXT NOT NULL,
 "startMs" INTEGER NOT NULL, "endMs" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("startMs" >= 0 AND "endMs" > "startMs")
);
CREATE INDEX "MediaVocabularyCapture_wordId_createdAt_idx" ON "MediaVocabularyCapture"("wordId","createdAt");
COMMIT;
