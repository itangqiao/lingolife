CREATE TABLE "MissionAnswer" ("wordId" TEXT NOT NULL, "answer" TEXT NOT NULL DEFAULT '', "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "MissionAnswer_pkey" PRIMARY KEY ("wordId"));
ALTER TABLE "MissionAnswer" ADD CONSTRAINT "MissionAnswer_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
