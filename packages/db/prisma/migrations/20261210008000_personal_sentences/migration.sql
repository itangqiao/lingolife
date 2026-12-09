BEGIN;
CREATE TABLE "PersonalSentence" (
 "id" TEXT PRIMARY KEY, "key" TEXT NOT NULL, "sentence" TEXT NOT NULL,
 "title" TEXT NOT NULL DEFAULT '', "source" TEXT NOT NULL DEFAULT '', "version" INTEGER NOT NULL DEFAULT 0,
 "archivedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CHECK (length("sentence") BETWEEN 1 AND 2000 AND length("title")<=120 AND length("source")<=500 AND "version">=0)
);
CREATE UNIQUE INDEX "PersonalSentence_key_key" ON "PersonalSentence"("key");
CREATE INDEX "PersonalSentence_archivedAt_updatedAt_idx" ON "PersonalSentence"("archivedAt","updatedAt");
CREATE TABLE "PersonalSentenceAnalysis" (
 "id" TEXT PRIMARY KEY, "sentenceId" TEXT NOT NULL REFERENCES "PersonalSentence"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "version" INTEGER NOT NULL, "data" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("version">0 AND jsonb_typeof("data")='object')
);
CREATE UNIQUE INDEX "PersonalSentenceAnalysis_sentenceId_version_key" ON "PersonalSentenceAnalysis"("sentenceId","version");
COMMIT;
