ALTER TABLE "ReadingDocument" ADD COLUMN "seriesKey" TEXT, ADD COLUMN "chapterIndex" INTEGER;
CREATE UNIQUE INDEX "ReadingDocument_seriesKey_chapterIndex_key" ON "ReadingDocument"("seriesKey", "chapterIndex");
ALTER TABLE "ReadingDocument" ADD CONSTRAINT "ReadingDocument_chapter_pair_check" CHECK (("seriesKey" IS NULL AND "chapterIndex" IS NULL) OR ("seriesKey" IS NOT NULL AND "chapterIndex" IS NOT NULL AND "chapterIndex" BETWEEN 1 AND 8));
