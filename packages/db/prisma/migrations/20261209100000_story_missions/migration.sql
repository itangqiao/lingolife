CREATE TABLE "StoryMissionClaim" (
 "id" TEXT PRIMARY KEY,
 "level" TEXT NOT NULL,
 "missionId" TEXT NOT NULL,
 "period" TEXT NOT NULL,
 "category" TEXT NOT NULL CHECK ("category" IN ('learning','world')),
 "points" INTEGER NOT NULL CHECK ("points">0),
 "evidence" JSONB NOT NULL,
 "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("level","missionId","period")
);
CREATE INDEX "StoryMissionClaim_level_category_idx" ON "StoryMissionClaim"("level","category");
