CREATE TABLE "CoreReadingSignal" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "contextId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CoreReadingSignal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CoreReadingSignal_unitId_itemId_contextId_kind_key" ON "CoreReadingSignal"("unitId", "itemId", "contextId", "kind");
CREATE INDEX "CoreReadingSignal_level_createdAt_idx" ON "CoreReadingSignal"("level", "createdAt");
CREATE INDEX "CoreReadingSignal_unitId_itemId_idx" ON "CoreReadingSignal"("unitId", "itemId");
