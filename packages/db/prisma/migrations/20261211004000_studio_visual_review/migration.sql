CREATE TABLE "StudioVisualReview" (
 "id" TEXT NOT NULL,
 "planId" TEXT NOT NULL,
 "taskId" TEXT NOT NULL,
 "slot" INTEGER NOT NULL,
 "evidence" TEXT NOT NULL,
 "status" TEXT NOT NULL,
 "categories" TEXT[] NOT NULL,
 "note" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioVisualReview_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StudioVisualReview_planId_taskId_slot_createdAt_idx" ON "StudioVisualReview"("planId","taskId","slot","createdAt");
CREATE INDEX "StudioVisualReview_planId_createdAt_idx" ON "StudioVisualReview"("planId","createdAt");
