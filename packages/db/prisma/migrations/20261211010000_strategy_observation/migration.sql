CREATE TABLE "StrategyObservation" (
  "id" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StrategyObservation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StrategyObservation_label_check" CHECK (char_length("label") BETWEEN 1 AND 80 AND btrim("label") <> ''),
  CONSTRAINT "StrategyObservation_date_check" CHECK ("date" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
CREATE UNIQUE INDEX "StrategyObservation_date_label_key" ON "StrategyObservation"("date","label");
CREATE INDEX "StrategyObservation_date_createdAt_id_idx" ON "StrategyObservation"("date","createdAt","id");
