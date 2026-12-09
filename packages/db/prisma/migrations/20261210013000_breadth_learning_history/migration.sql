CREATE TABLE "WordBreadthState" (
 "wordId" TEXT NOT NULL,
 "deferCount" INTEGER NOT NULL DEFAULT 0,
 "dueAt" TIMESTAMP(3),
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "WordBreadthState_pkey" PRIMARY KEY ("wordId"),
 CONSTRAINT "breadth_defer_count_nonnegative" CHECK ("deferCount" >= 0)
);
CREATE TABLE "WordBreadthDecision" (
 "id" TEXT NOT NULL,
 "wordId" TEXT NOT NULL,
 "action" TEXT NOT NULL,
 "before" "Mastery" NOT NULL,
 "after" "Mastery" NOT NULL,
 "dueAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "WordBreadthDecision_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "breadth_action_valid" CHECK ("action" IN ('known','later')),
 CONSTRAINT "breadth_due_valid" CHECK (("action" = 'later' AND "dueAt" IS NOT NULL AND "before" = 'NEW' AND "after" = 'NEW') OR ("action" = 'known' AND "dueAt" IS NULL AND "after" <> 'NEW'))
);
CREATE INDEX "WordBreadthState_dueAt_idx" ON "WordBreadthState"("dueAt");
CREATE INDEX "WordBreadthDecision_createdAt_idx" ON "WordBreadthDecision"("createdAt");
CREATE INDEX "WordBreadthDecision_wordId_createdAt_idx" ON "WordBreadthDecision"("wordId","createdAt");
ALTER TABLE "WordBreadthState" ADD CONSTRAINT "WordBreadthState_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WordBreadthDecision" ADD CONSTRAINT "WordBreadthDecision_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
