CREATE TABLE "CollocationRecognitionRound" (
    "id" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL,
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestHash" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    CONSTRAINT "CollocationRecognitionRound_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CollocationRecognitionRound_times_check" CHECK ("startedAt" <= "finishedAt"),
    CONSTRAINT "CollocationRecognitionRound_hash_check" CHECK ("requestHash" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "CollocationRecognitionRound_items_check" CHECK (CASE WHEN jsonb_typeof("items") = 'array' THEN jsonb_array_length("items") BETWEEN 1 AND 10 ELSE false END)
);
CREATE INDEX "CollocationRecognitionRound_savedAt_id_idx" ON "CollocationRecognitionRound"("savedAt", "id");
