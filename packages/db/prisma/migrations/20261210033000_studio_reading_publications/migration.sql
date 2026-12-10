CREATE TABLE "StudioReadingPublication" (
 "documentId" TEXT NOT NULL,
 "assetId" TEXT NOT NULL,
 "digest" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "candidate" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioReadingPublication_pkey" PRIMARY KEY ("documentId"),
 CONSTRAINT "StudioReadingPublication_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ReadingDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "StudioReadingPublication_assetId_digest_key" ON "StudioReadingPublication"("assetId","digest");
