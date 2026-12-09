CREATE TABLE "StudioContentReview" (
 "targetKey" TEXT PRIMARY KEY,
 "version" INTEGER NOT NULL CHECK ("version" > 0),
 "status" TEXT NOT NULL CHECK ("status" IN ('pending','in_review','changes_requested','approved')),
 "priority" TEXT NOT NULL CHECK ("priority" IN ('low','normal','high')),
 "tags" TEXT[] NOT NULL,
 "checks" TEXT[] NOT NULL,
 "note" TEXT NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "StudioContentReviewEvent" (
 "targetKey" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "status" TEXT NOT NULL,
 "priority" TEXT NOT NULL,
 "tags" TEXT[] NOT NULL,
 "checks" TEXT[] NOT NULL,
 "note" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("targetKey","version"),
 FOREIGN KEY ("targetKey") REFERENCES "StudioContentReview"("targetKey") ON DELETE RESTRICT ON UPDATE CASCADE
);
