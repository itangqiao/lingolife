CREATE TABLE "WordSenseCollocationQuiz" (
 "id" TEXT NOT NULL,
 "collocationId" TEXT NOT NULL,
 "collocationVersion" INTEGER NOT NULL,
 "collocationFingerprint" TEXT NOT NULL,
 "senseFingerprint" TEXT NOT NULL,
 "exampleId" TEXT,
 "example" TEXT NOT NULL,
 "prompt" TEXT NOT NULL,
 "phrase" TEXT NOT NULL,
 "meaning" TEXT NOT NULL,
 "part" TEXT NOT NULL,
 "response" TEXT,
 "correct" BOOLEAN,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "answeredAt" TIMESTAMP(3),
 CONSTRAINT "WordSenseCollocationQuiz_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "WordSenseCollocationQuiz_collocationId_fkey" FOREIGN KEY ("collocationId") REFERENCES "WordSenseCollocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "WordSenseCollocationQuiz_answer_state_check" CHECK (("response" IS NULL AND "correct" IS NULL AND "answeredAt" IS NULL) OR ("response" IS NOT NULL AND "correct" IS NOT NULL AND "answeredAt" IS NOT NULL))
);
CREATE INDEX "WordSenseCollocationQuiz_collocationId_answeredAt_idx" ON "WordSenseCollocationQuiz"("collocationId","answeredAt");
