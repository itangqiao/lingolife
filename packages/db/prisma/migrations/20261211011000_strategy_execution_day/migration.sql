CREATE TABLE "StrategyExecutionDay" (
  "observationId" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StrategyExecutionDay_pkey" PRIMARY KEY ("observationId","date"),
  CONSTRAINT "StrategyExecutionDay_status_check" CHECK ("status" IN ('done','partial','skipped')),
  CONSTRAINT "StrategyExecutionDay_date_check" CHECK ("date" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  CONSTRAINT "StrategyExecutionDay_observationId_fkey" FOREIGN KEY ("observationId") REFERENCES "StrategyObservation"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
