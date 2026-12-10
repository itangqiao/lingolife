CREATE TABLE "StudioMediaOperation" (
 "id" TEXT NOT NULL,
 "label" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "undoneAt" TIMESTAMP(3),
 CONSTRAINT "StudioMediaOperation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StudioMediaOperation_createdAt_id_idx" ON "StudioMediaOperation"("createdAt","id");
CREATE TABLE "StudioMediaOperationItem" (
 "operationId" TEXT NOT NULL,
 "path" TEXT NOT NULL,
 "beforeTags" TEXT[] NOT NULL,
 "beforeNote" TEXT NOT NULL,
 "beforeVersion" INTEGER NOT NULL,
 "afterTags" TEXT[] NOT NULL,
 "afterNote" TEXT NOT NULL,
 "afterVersion" INTEGER NOT NULL,
 CONSTRAINT "StudioMediaOperationItem_pkey" PRIMARY KEY ("operationId","path"),
 CONSTRAINT "StudioMediaOperationItem_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "StudioMediaOperation"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
