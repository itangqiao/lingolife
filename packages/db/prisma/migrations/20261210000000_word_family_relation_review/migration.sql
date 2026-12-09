BEGIN;
CREATE TABLE "WordFamilyRelationReview" (
 "id" TEXT PRIMARY KEY, "lessonId" TEXT NOT NULL, "base" TEXT NOT NULL, "derived" TEXT NOT NULL,
 "baseWordId" TEXT NOT NULL, "derivedWordId" TEXT NOT NULL, "fingerprint" TEXT NOT NULL,
 "status" TEXT NOT NULL, "familyId" TEXT REFERENCES "WordFamily"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CHECK ("status" IN ('pending','accepted','rejected')),
 CHECK (("status"='accepted') = ("familyId" IS NOT NULL)),
 CHECK ("base"<>"derived")
);
CREATE UNIQUE INDEX "WordFamilyRelationReview_lessonId_base_derived_key" ON "WordFamilyRelationReview"("lessonId","base","derived");
CREATE INDEX "WordFamilyRelationReview_status_idx" ON "WordFamilyRelationReview"("status");
COMMIT;
