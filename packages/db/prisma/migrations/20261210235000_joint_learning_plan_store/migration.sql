CREATE TABLE "JointLearningPlanStore" (
 "id" INTEGER NOT NULL,
 "revision" INTEGER NOT NULL,
 "snapshot" JSONB NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "JointLearningPlanStore_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "JointLearningPlanStore_singleton" CHECK ("id"=1),
 CONSTRAINT "JointLearningPlanStore_revision" CHECK ("revision">=1)
);
