CREATE TABLE "SpiralGrammarAttempt" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "unitId" TEXT NOT NULL,
 "level" TEXT NOT NULL CHECK ("level" IN ('A1','A2','B1','B2','C1','C2')),
 "question" INTEGER NOT NULL CHECK ("question" >= 0),
 "selected" INTEGER NOT NULL CHECK ("selected" BETWEEN 0 AND 2),
 "correct" BOOLEAN NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "SpiralGrammarAttempt_unitId_level_createdAt_idx" ON "SpiralGrammarAttempt"("unitId","level","createdAt");
