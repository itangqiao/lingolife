CREATE TABLE "StudioLibraryRevision" (
 "version" INTEGER NOT NULL,
 "payload" TEXT NOT NULL,
 "checksum" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioLibraryRevision_pkey" PRIMARY KEY ("version"),
 CONSTRAINT "StudioLibraryRevision_positive_version" CHECK ("version" > 0)
);
