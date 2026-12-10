CREATE TABLE "StudioStoryReview" (
 "revisionId" TEXT NOT NULL,
 "state" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "note" TEXT NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "StudioStoryReview_pkey" PRIMARY KEY ("revisionId"),
 CONSTRAINT "StudioStoryReview_state_check" CHECK ("state" IN ('draft','in-review','revision-requested','approved','archived')),
 CONSTRAINT "StudioStoryReview_version_check" CHECK ("version" > 0),
 CONSTRAINT "StudioStoryReview_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "StoryRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "StudioStoryReviewEvent" (
 "id" TEXT NOT NULL,
 "revisionId" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "fromState" TEXT NOT NULL,
 "toState" TEXT NOT NULL,
 "note" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioStoryReviewEvent_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudioStoryReviewEvent_version_check" CHECK ("version" > 0),
 CONSTRAINT "StudioStoryReviewEvent_from_check" CHECK ("fromState" IN ('draft','in-review','revision-requested','approved','archived')),
 CONSTRAINT "StudioStoryReviewEvent_to_check" CHECK ("toState" IN ('draft','in-review','revision-requested','approved','archived')),
 CONSTRAINT "StudioStoryReviewEvent_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "StoryRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "StudioStoryReviewEvent_revisionId_version_key" ON "StudioStoryReviewEvent"("revisionId","version");
CREATE INDEX "StudioStoryReviewEvent_createdAt_idx" ON "StudioStoryReviewEvent"("createdAt");
