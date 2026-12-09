BEGIN;
CREATE TABLE "RewriteDiagnostic" (
 "id" TEXT PRIMARY KEY, "attemptId" TEXT NOT NULL UNIQUE REFERENCES "RegisterRewriteAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "provider" TEXT NOT NULL, "summary" TEXT NOT NULL, "revision" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("provider" IN ('api','codex'))
);
CREATE TABLE "RewriteDiagnosticIssue" (
 "id" TEXT PRIMARY KEY, "diagnosticId" TEXT NOT NULL REFERENCES "RewriteDiagnostic"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "index" INTEGER NOT NULL, "kind" TEXT NOT NULL, "quote" TEXT NOT NULL, "replacement" TEXT NOT NULL, "reason" TEXT NOT NULL,
 "start" INTEGER NOT NULL, "end" INTEGER NOT NULL, "status" TEXT NOT NULL DEFAULT 'pending',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "reviewedAt" TIMESTAMP(3),
 CHECK ("index" BETWEEN 0 AND 7), CHECK ("kind" IN ('grammar','collocation','meaning','register','spelling')),
 CHECK ("start">=0 AND "end">"start"),
 CHECK (("status"='pending' AND "reviewedAt" IS NULL) OR ("status" IN ('accepted','dismissed') AND "reviewedAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "RewriteDiagnosticIssue_diagnosticId_index_key" ON "RewriteDiagnosticIssue"("diagnosticId","index");
CREATE INDEX "RewriteDiagnosticIssue_status_kind_idx" ON "RewriteDiagnosticIssue"("status","kind");
COMMIT;
