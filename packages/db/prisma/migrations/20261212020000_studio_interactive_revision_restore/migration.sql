ALTER TABLE "StudioInteractiveAssetRevision" ADD COLUMN "restoredFromVersion" INTEGER;
ALTER TABLE "StudioInteractiveAssetRevision"
 ADD CONSTRAINT "StudioInteractiveAssetRevision_restoredFromVersion_check"
 CHECK ("restoredFromVersion" IS NULL OR "restoredFromVersion" > 0);
