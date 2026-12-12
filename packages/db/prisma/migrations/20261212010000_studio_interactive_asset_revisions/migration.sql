CREATE TABLE "StudioInteractiveAssetRevision" (
 "id" TEXT NOT NULL,
 "assetType" TEXT NOT NULL,
 "assetId" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "content" JSONB NOT NULL,
 "digest" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'published',
 "isBaseline" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "publishedAt" TIMESTAMP(3),
 CONSTRAINT "StudioInteractiveAssetRevision_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudioInteractiveAssetRevision_version_check" CHECK ("version" > 0),
 CONSTRAINT "StudioInteractiveAssetRevision_status_check" CHECK ("status" IN ('draft','in-review','revision-requested','approved','published','archived'))
);
CREATE UNIQUE INDEX "StudioInteractiveAssetRevision_assetType_assetId_version_key"
 ON "StudioInteractiveAssetRevision"("assetType","assetId","version");
CREATE INDEX "StudioInteractiveAssetRevision_assetType_assetId_version_idx"
 ON "StudioInteractiveAssetRevision"("assetType","assetId","version");
CREATE INDEX "StudioInteractiveAssetRevision_status_assetType_idx"
 ON "StudioInteractiveAssetRevision"("status","assetType");
CREATE INDEX "StudioInteractiveAssetRevision_digest_idx"
 ON "StudioInteractiveAssetRevision"("digest");
