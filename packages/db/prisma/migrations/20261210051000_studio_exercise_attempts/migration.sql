CREATE TABLE "StudioExerciseAttempt" (
 "id" TEXT NOT NULL,
 "revisionId" TEXT NOT NULL,
 "answers" INTEGER[] NOT NULL,
 "correct" INTEGER NOT NULL,
 "total" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StudioExerciseAttempt_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudioExerciseAttempt_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "StudioExerciseRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "StudioExerciseAttempt_score_check" CHECK ("correct" >= 0 AND "total" > 0 AND "correct" <= "total")
);
CREATE INDEX "StudioExerciseAttempt_revisionId_createdAt_idx" ON "StudioExerciseAttempt"("revisionId","createdAt");
