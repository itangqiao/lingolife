CREATE TABLE "KnownVocabularyImport" (
 "id" TEXT NOT NULL,
 "words" TEXT[] NOT NULL,
 "createdCount" INTEGER NOT NULL,
 "promotedCount" INTEGER NOT NULL,
 "preservedCount" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "KnownVocabularyImport_pkey" PRIMARY KEY ("id")
);
