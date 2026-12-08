BEGIN;
CREATE TABLE "VocabularyProfileSource" ("id" TEXT PRIMARY KEY, "title" TEXT NOT NULL, "version" TEXT NOT NULL, "sourceUrl" TEXT NOT NULL, "license" TEXT NOT NULL, "attribution" TEXT NOT NULL, "blobSha" TEXT NOT NULL, "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE "LexemeProfile" ("sourceId" TEXT NOT NULL REFERENCES "VocabularyProfileSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "rowNumber" INTEGER NOT NULL, "lexemeKey" TEXT NOT NULL REFERENCES "Lexeme"("normalized") ON DELETE RESTRICT ON UPDATE CASCADE, "headword" TEXT NOT NULL, "pos" TEXT NOT NULL, "cefr" TEXT NOT NULL, "metadata" JSONB NOT NULL, PRIMARY KEY ("sourceId","rowNumber"));
CREATE INDEX "LexemeProfile_lexemeKey_idx" ON "LexemeProfile"("lexemeKey");
CREATE INDEX "LexemeProfile_cefr_idx" ON "LexemeProfile"("cefr");
COMMIT;
