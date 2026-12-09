ALTER TABLE "WordSense" ADD COLUMN "mastery" "Mastery" NOT NULL DEFAULT 'NEW',
ADD COLUMN "reviewCard" JSONB,
ADD COLUMN "reviewDueAt" TIMESTAMP(3),
ADD COLUMN "reviewVersion" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "WordSense_archivedAt_reviewDueAt_idx" ON "WordSense"("archivedAt", "reviewDueAt");
CREATE TABLE "WordSenseReview" (
  "id" TEXT NOT NULL,
  "senseId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "reviewedAt" TIMESTAMP(3) NOT NULL,
  "previousVersion" INTEGER NOT NULL,
  "nextDueAt" TIMESTAMP(3) NOT NULL,
  "previousCard" JSONB NOT NULL,
  "nextCard" JSONB NOT NULL,
  "part" TEXT NOT NULL,
  "meaning" TEXT NOT NULL,
  "example" TEXT NOT NULL,
  CONSTRAINT "WordSenseReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WordSenseReview_rating_check" CHECK ("rating" BETWEEN 1 AND 4)
);
CREATE INDEX "WordSenseReview_senseId_reviewedAt_idx" ON "WordSenseReview"("senseId", "reviewedAt");
ALTER TABLE "WordSenseReview" ADD CONSTRAINT "WordSenseReview_senseId_fkey" FOREIGN KEY ("senseId") REFERENCES "WordSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
