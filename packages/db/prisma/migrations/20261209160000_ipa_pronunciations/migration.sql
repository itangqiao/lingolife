BEGIN;
CREATE TABLE "PronunciationSource" (
  "id" TEXT PRIMARY KEY, "title" TEXT NOT NULL, "version" TEXT NOT NULL,
  "locale" TEXT NOT NULL, "sourceUrl" TEXT NOT NULL, "license" TEXT NOT NULL,
  "attribution" TEXT NOT NULL, "blobSha" TEXT NOT NULL,
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "LexemePronunciation" (
  "sourceId" TEXT NOT NULL REFERENCES "PronunciationSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "rowNumber" INTEGER NOT NULL,
  "lexemeKey" TEXT NOT NULL REFERENCES "Lexeme"("normalized") ON DELETE RESTRICT ON UPDATE CASCADE,
  "headword" TEXT NOT NULL, "ipa" TEXT[] NOT NULL,
  PRIMARY KEY ("sourceId","rowNumber")
);
CREATE INDEX "LexemePronunciation_lexemeKey_idx" ON "LexemePronunciation"("lexemeKey");
COMMIT;
