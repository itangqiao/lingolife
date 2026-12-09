ALTER TABLE "WordSenseCollocationComposition" ADD COLUMN "support" TEXT NOT NULL DEFAULT 'full';
ALTER TABLE "WordSenseCollocationComposition" ADD CONSTRAINT "WordSenseCollocationComposition_support_check" CHECK ("support" IN ('full','meaning','independent'));
