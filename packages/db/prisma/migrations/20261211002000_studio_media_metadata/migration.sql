CREATE TABLE "StudioMediaMetadata" (
 "path" TEXT NOT NULL,
 "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 "note" TEXT NOT NULL DEFAULT '',
 "version" INTEGER NOT NULL DEFAULT 1,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "StudioMediaMetadata_pkey" PRIMARY KEY ("path")
);
