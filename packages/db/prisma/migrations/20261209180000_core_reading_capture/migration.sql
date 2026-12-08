CREATE TABLE "CoreReadingCapture" (
 "id" TEXT NOT NULL,
 "wordId" TEXT NOT NULL,
 "unitId" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "paragraph" INTEGER NOT NULL,
 "surface" TEXT NOT NULL,
 "meaning" TEXT NOT NULL,
 "context" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CoreReadingCapture_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "CoreReadingCapture_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CoreReadingCapture_level_createdAt_idx" ON "CoreReadingCapture"("level","createdAt");
CREATE INDEX "CoreReadingCapture_wordId_idx" ON "CoreReadingCapture"("wordId");
CREATE INDEX "CoreReadingCapture_unitId_idx" ON "CoreReadingCapture"("unitId");
