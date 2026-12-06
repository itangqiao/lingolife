ALTER TABLE "ReadingDocument" ADD COLUMN "sourceBackupId" TEXT;
CREATE UNIQUE INDEX "ReadingDocument_sourceBackupId_key" ON "ReadingDocument"("sourceBackupId");
