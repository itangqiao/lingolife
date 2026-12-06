ALTER TABLE "ChatMessage" ADD COLUMN "requestId" TEXT;
CREATE UNIQUE INDEX "ChatMessage_sessionId_requestId_key" ON "ChatMessage"("sessionId", "requestId");
