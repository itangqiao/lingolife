ALTER TABLE "SenseCurationBatch" ADD COLUMN "undoneAt" TIMESTAMP(3), ADD COLUMN "undoneSenseIds" JSONB;
ALTER TABLE "SenseCurationBatch" ADD CONSTRAINT "curation_undo_pair" CHECK (("undoneAt" IS NULL) = ("undoneSenseIds" IS NULL));
