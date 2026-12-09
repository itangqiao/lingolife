CREATE TABLE "VocabularyDailySnapshot" (
  "date" TEXT NOT NULL,
  "capturedAt" TIMESTAMP(3) NOT NULL,
  "method" TEXT NOT NULL,
  "recorded" INTEGER NOT NULL,
  "knownForms" INTEGER NOT NULL,
  "headwordEstimate" INTEGER NOT NULL,
  "knownPhrases" INTEGER NOT NULL,
  CONSTRAINT "VocabularyDailySnapshot_pkey" PRIMARY KEY ("date")
);
