CREATE TABLE "StudioExerciseRevision" (
 "id" TEXT NOT NULL,
 "assetId" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "digest" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "candidate" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "publishedAt" TIMESTAMP(3),
 CONSTRAINT "StudioExerciseRevision_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudioExerciseRevision_positive_version" CHECK ("version" > 0)
);
CREATE UNIQUE INDEX "StudioExerciseRevision_assetId_version_key" ON "StudioExerciseRevision"("assetId","version");
CREATE INDEX "StudioExerciseRevision_publishedAt_idx" ON "StudioExerciseRevision"("publishedAt");
