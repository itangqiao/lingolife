BEGIN;
CREATE TABLE "RegisterRewriteAttempt" (
 "id" TEXT PRIMARY KEY, "taskId" TEXT NOT NULL, "kind" TEXT NOT NULL, "level" TEXT NOT NULL, "title" TEXT NOT NULL,
 "source" TEXT NOT NULL, "instruction" TEXT NOT NULL, "criteria" TEXT[] NOT NULL, "references" TEXT[] NOT NULL, "note" TEXT NOT NULL,
 "response" TEXT NOT NULL, "rating" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "ratedAt" TIMESTAMP(3),
 CHECK ("kind" IN ('casual','workplace','academic')),
 CHECK ("level" IN ('A2','B1','B2')),
 CHECK (length(btrim("response")) BETWEEN 1 AND 2000),
 CHECK (cardinality("criteria")=3 AND cardinality("references")=2),
 CHECK (("rating" IS NULL AND "ratedAt" IS NULL) OR ("rating" IS NOT NULL AND "rating" IN ('retry','mostly','comfortable') AND "ratedAt" IS NOT NULL))
);
CREATE INDEX "RegisterRewriteAttempt_taskId_createdAt_idx" ON "RegisterRewriteAttempt"("taskId","createdAt");
CREATE INDEX "RegisterRewriteAttempt_kind_createdAt_idx" ON "RegisterRewriteAttempt"("kind","createdAt");
COMMIT;
