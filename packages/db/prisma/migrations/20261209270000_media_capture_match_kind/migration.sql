BEGIN;
ALTER TABLE "MediaVocabularyCapture" ADD COLUMN "matchKind" TEXT NOT NULL DEFAULT 'exact';
ALTER TABLE "MediaVocabularyCapture" ADD CONSTRAINT "MediaVocabularyCapture_matchKind_check" CHECK ("matchKind" IN ('exact','recorded','inferred'));
COMMIT;
