CREATE TABLE "LegacyBackup" (
    "id" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LegacyBackup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LegacyBackup_digest_key" ON "LegacyBackup"("digest");
