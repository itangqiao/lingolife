CREATE TABLE "StudioProductionStoryOutput" (
 "taskId" TEXT NOT NULL,
 "revisionId" TEXT NOT NULL,
 "note" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioProductionStoryOutput_pkey" PRIMARY KEY ("taskId","revisionId"),
 CONSTRAINT "StudioProductionStoryOutput_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "StudioProductionTask"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "StudioProductionStoryOutput_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "StoryRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "StudioProductionStoryOutput_revisionId_idx" ON "StudioProductionStoryOutput"("revisionId");
