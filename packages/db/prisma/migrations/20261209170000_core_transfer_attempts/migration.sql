CREATE TABLE "CoreTransferAttempt" (
 "id" TEXT NOT NULL,
 "questionId" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "selected" INTEGER NOT NULL,
 "correct" BOOLEAN NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CoreTransferAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CoreTransferAttempt_level_createdAt_idx" ON "CoreTransferAttempt"("level","createdAt");
CREATE INDEX "CoreTransferAttempt_questionId_createdAt_idx" ON "CoreTransferAttempt"("questionId","createdAt");
