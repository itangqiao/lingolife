CREATE TABLE "StoryChapterCompletion" (
 "id" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "chapterIndex" INTEGER NOT NULL,
 "choice" INTEGER NOT NULL,
 "correct" BOOLEAN NOT NULL,
 "answer" TEXT NOT NULL,
 "difficulty" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StoryChapterCompletion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StoryChapterCompletion_level_chapterIndex_key" ON "StoryChapterCompletion"("level", "chapterIndex");
