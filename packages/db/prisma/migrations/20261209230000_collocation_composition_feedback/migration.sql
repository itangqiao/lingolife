CREATE TABLE "WordSenseCompositionFeedback" (
 "compositionId" TEXT NOT NULL,
 "provider" TEXT NOT NULL,
 "feedback" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "WordSenseCompositionFeedback_pkey" PRIMARY KEY ("compositionId"),
 CONSTRAINT "WordSenseCompositionFeedback_compositionId_fkey" FOREIGN KEY ("compositionId") REFERENCES "WordSenseCollocationComposition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "WordSenseCompositionFeedback_provider_check" CHECK ("provider" IN ('api','codex'))
);
