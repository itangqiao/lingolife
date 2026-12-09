ALTER TABLE "WordSenseQuiz" ADD COLUMN "exampleId" TEXT;
CREATE INDEX "WordSenseQuiz_exampleId_answeredAt_idx" ON "WordSenseQuiz"("exampleId","answeredAt");
ALTER TABLE "WordSenseQuiz" ADD CONSTRAINT "WordSenseQuiz_exampleId_fkey" FOREIGN KEY ("exampleId") REFERENCES "WordSenseExample"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
