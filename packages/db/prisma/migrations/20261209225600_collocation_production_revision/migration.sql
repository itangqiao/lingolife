CREATE TABLE "WordSenseCollocationRevision" (
 "quizId" TEXT NOT NULL,
 "response" TEXT NOT NULL,
 "targetHit" BOOLEAN NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "WordSenseCollocationRevision_pkey" PRIMARY KEY ("quizId"),
 CONSTRAINT "WordSenseCollocationRevision_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "WordSenseCollocationFeedback"("quizId") ON DELETE RESTRICT ON UPDATE CASCADE
);
