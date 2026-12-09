ALTER TABLE "WordSenseCollocationComposition" ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'general', ADD COLUMN "guidance" JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE "WordSenseCollocationComposition" ADD CONSTRAINT "WordSenseCollocationComposition_mode_check" CHECK ("mode" IN ('general','speaking-p1','speaking-p2','speaking-p3','writing-t2'));
