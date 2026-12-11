-- Existing observations predate sense coverage measurement; leave them NULL.
ALTER TABLE "VocabularyDailySnapshot"
  ADD COLUMN "senseTotal" INTEGER,
  ADD COLUMN "senseKnown" INTEGER,
  ADD COLUMN "wordsWithSenses" INTEGER;
