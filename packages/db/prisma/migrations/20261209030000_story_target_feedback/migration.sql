CREATE TABLE "StoryTargetFeedback" (
 "revisionId" TEXT NOT NULL,
 "target" TEXT NOT NULL,
 "lookedUp" BOOLEAN NOT NULL DEFAULT false,
 "understood" BOOLEAN NOT NULL DEFAULT false,
 "recall" TEXT,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "StoryTargetFeedback_pkey" PRIMARY KEY ("revisionId","target"),
 CONSTRAINT "StoryTargetFeedback_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "StoryRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "StoryTargetFeedback_recall_check" CHECK ("recall" IS NULL OR "recall" IN ('known','missed'))
);
CREATE INDEX "StoryTargetFeedback_updatedAt_idx" ON "StoryTargetFeedback"("updatedAt");
