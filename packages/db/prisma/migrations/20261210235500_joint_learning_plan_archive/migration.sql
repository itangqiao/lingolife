CREATE TABLE "JointLearningPlanArchive" (
 "since" TEXT NOT NULL,
 "until" TEXT NOT NULL,
 "snapshot" JSONB NOT NULL,
 CONSTRAINT "JointLearningPlanArchive_pkey" PRIMARY KEY ("since"),
 CONSTRAINT "JointLearningPlanArchive_interval" CHECK ("since" < "until")
);
-- Preserve all history still retained by the original singleton.
INSERT INTO "JointLearningPlanArchive" ("since","until","snapshot")
SELECT entry->'plan'->>'since',entry->>'until',entry->'plan'
FROM "JointLearningPlanStore" AS store
CROSS JOIN LATERAL jsonb_array_elements(
 CASE WHEN jsonb_typeof(store."snapshot"->'history') = 'array'
 THEN store."snapshot"->'history' ELSE '[]'::jsonb END
) AS h(entry);
