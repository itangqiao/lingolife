ALTER TABLE "WordSenseCollocation" ADD COLUMN "reviewCard" JSONB, ADD COLUMN "reviewDueAt" TIMESTAMP(3), ADD COLUMN "reviewVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "WordSenseCollocation" ADD CONSTRAINT "WordSenseCollocation_review_state_check" CHECK (("reviewCard" IS NULL) = ("reviewDueAt" IS NULL) AND "reviewVersion" >= 0);
CREATE TABLE "WordSenseCollocationReview" (
 "id" TEXT NOT NULL,
 "collocationId" TEXT NOT NULL,
 "collocationVersion" INTEGER NOT NULL,
 "collocationFingerprint" TEXT NOT NULL,
 "senseFingerprint" TEXT NOT NULL,
 "rating" INTEGER NOT NULL,
 "reviewedAt" TIMESTAMP(3) NOT NULL,
 "previousVersion" INTEGER NOT NULL,
 "nextDueAt" TIMESTAMP(3) NOT NULL,
 "previousCard" JSONB NOT NULL,
 "nextCard" JSONB NOT NULL,
 "phrase" TEXT NOT NULL,
 "meaning" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "example" TEXT NOT NULL,
 CONSTRAINT "WordSenseCollocationReview_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "WordSenseCollocationReview_collocationId_fkey" FOREIGN KEY ("collocationId") REFERENCES "WordSenseCollocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "WordSenseCollocationReview_rating_check" CHECK ("rating" BETWEEN 1 AND 4 AND "previousVersion" >= 0)
);
CREATE INDEX "WordSenseCollocationReview_collocationId_reviewedAt_idx" ON "WordSenseCollocationReview"("collocationId","reviewedAt");
