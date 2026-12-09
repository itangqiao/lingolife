ALTER TABLE "WordSenseCollocationRevision" ADD COLUMN "recheckProvider" TEXT, ADD COLUMN "recheck" JSONB, ADD COLUMN "recheckedAt" TIMESTAMP(3);
ALTER TABLE "WordSenseCollocationRevision" ADD CONSTRAINT "WordSenseCollocationRevision_recheck_check" CHECK (
 ("recheckProvider" IS NULL AND "recheck" IS NULL AND "recheckedAt" IS NULL) OR
 ("recheckProvider" IS NOT NULL AND "recheckProvider" IN ('api','codex') AND "recheck" IS NOT NULL AND "recheckedAt" IS NOT NULL)
);
CREATE TABLE "WordSenseCollocationComposition" (
 "id" TEXT NOT NULL,
 "bankId" TEXT,
 "unitId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "level" TEXT NOT NULL,
 "prompt" TEXT NOT NULL,
 "targets" JSONB NOT NULL,
 "response" TEXT,
 "evidence" JSONB,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "answeredAt" TIMESTAMP(3),
 CONSTRAINT "WordSenseCollocationComposition_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "WordSenseCollocationComposition_answer_check" CHECK (("response" IS NULL AND "evidence" IS NULL AND "answeredAt" IS NULL) OR ("response" IS NOT NULL AND "evidence" IS NOT NULL AND "answeredAt" IS NOT NULL))
);
CREATE INDEX "WordSenseCollocationComposition_bankId_answeredAt_idx" ON "WordSenseCollocationComposition"("bankId","answeredAt");
CREATE INDEX "WordSenseCollocationComposition_unitId_answeredAt_idx" ON "WordSenseCollocationComposition"("unitId","answeredAt");
