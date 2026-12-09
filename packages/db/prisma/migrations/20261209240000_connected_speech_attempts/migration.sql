BEGIN;
CREATE TABLE "ConnectedSpeechAttempt" (
 "id" TEXT PRIMARY KEY, "questionId" TEXT NOT NULL, "kind" TEXT NOT NULL, "level" TEXT NOT NULL,
 "speech" TEXT NOT NULL, "prompt" TEXT NOT NULL, "options" TEXT[] NOT NULL,
 "selected" INTEGER NOT NULL, "answer" INTEGER NOT NULL, "correct" BOOLEAN NOT NULL,
 "locale" TEXT NOT NULL, "cue" TEXT NOT NULL, "note" TEXT NOT NULL, "translation" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("kind" IN ('linking','weak','reduction','elision','rhythm')),
 CHECK ("level" IN ('A2','B1','B2')),
 CHECK ("locale" IN ('en-US','en-GB')),
 CHECK (cardinality("options") = 3 AND "selected" BETWEEN 0 AND 2 AND "answer" BETWEEN 0 AND 2),
 CHECK ("correct" = ("selected" = "answer"))
);
CREATE INDEX "ConnectedSpeechAttempt_kind_createdAt_idx" ON "ConnectedSpeechAttempt"("kind","createdAt");
CREATE INDEX "ConnectedSpeechAttempt_questionId_createdAt_idx" ON "ConnectedSpeechAttempt"("questionId","createdAt");
COMMIT;
