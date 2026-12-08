-- Keep the existing attempt table and historical rows. Expand only the topic level constraint.
ALTER TABLE "TopicVocabularyAttempt" DROP CONSTRAINT "TopicVocabularyAttempt_level_check";
ALTER TABLE "TopicVocabularyAttempt" ADD CONSTRAINT "TopicVocabularyAttempt_level_check" CHECK ("level" IN ('A1','A2','B1','B2','C1','C2'));
