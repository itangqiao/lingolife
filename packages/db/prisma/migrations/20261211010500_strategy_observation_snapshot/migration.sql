ALTER TABLE "StrategyObservation" ADD COLUMN "frozenAt" TIMESTAMP(3), ADD COLUMN "snapshot" JSONB;
ALTER TABLE "StrategyObservation" ADD CONSTRAINT "StrategyObservation_snapshot_pair_check" CHECK (("frozenAt" IS NULL AND "snapshot" IS NULL) OR ("frozenAt" IS NOT NULL AND "snapshot" IS NOT NULL AND jsonb_typeof("snapshot") = 'object'));
