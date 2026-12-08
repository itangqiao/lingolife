ALTER TABLE "TopicVocabularyAttempt"
  ADD COLUMN "analysisAnswers" JSONB,
  ADD COLUMN "analysisCorrect" INTEGER,
  ADD COLUMN "analysisTotal" INTEGER;

ALTER TABLE "TopicVocabularyAttempt"
  ADD CONSTRAINT "TopicVocabularyAttempt_analysis_result_check"
  CHECK (
    (
      "analysisAnswers" IS NULL
      AND "analysisCorrect" IS NULL
      AND "analysisTotal" IS NULL
    )
    OR (
      "analysisAnswers" IS NOT NULL
      AND jsonb_typeof("analysisAnswers") = 'array'
      AND "analysisCorrect" IS NOT NULL
      AND "analysisTotal" IS NOT NULL
      AND "analysisTotal" > 0
      AND "analysisCorrect" >= 0
      AND "analysisCorrect" <= "analysisTotal"
      AND CASE WHEN jsonb_typeof("analysisAnswers") = 'array' THEN jsonb_array_length("analysisAnswers") = "analysisTotal" ELSE false END
    )
  );
