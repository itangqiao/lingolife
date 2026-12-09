CREATE TABLE "WordSenseCollocationFeedback" (
 "quizId" TEXT NOT NULL,
 "provider" TEXT NOT NULL,
 "feedback" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "WordSenseCollocationFeedback_pkey" PRIMARY KEY ("quizId"),
 CONSTRAINT "WordSenseCollocationFeedback_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "WordSenseCollocationQuiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "WordSenseCollocationFeedback_provider_check" CHECK ("provider" IN ('api','codex'))
);
