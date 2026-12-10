CREATE TABLE "ReadingSenseRecognition" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "passageId" TEXT NOT NULL,
    "passageDigest" TEXT NOT NULL,
    "bodyHash" TEXT NOT NULL,
    "paragraph" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "senseId" TEXT NOT NULL,
    "senseFingerprint" TEXT NOT NULL,
    "part" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "context" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReadingSenseRecognition_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ReadingSenseRecognition_paragraph_check" CHECK ("paragraph" > 0),
    CONSTRAINT "ReadingSenseRecognition_result_check" CHECK ("result" IN ('recognized','reinforce')),
    CONSTRAINT "ReadingSenseRecognition_bodyHash_check" CHECK ("bodyHash" ~ '^[0-9a-f]{64}$')
);
CREATE UNIQUE INDEX "ReadingSenseRecognition_sessionId_term_paragraph_key" ON "ReadingSenseRecognition"("sessionId", "term", "paragraph");
CREATE INDEX "ReadingSenseRecognition_senseId_createdAt_idx" ON "ReadingSenseRecognition"("senseId", "createdAt");
