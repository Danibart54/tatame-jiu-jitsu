-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Stage" AS ENUM ('youtube', 'gemini', 'audit');

-- CreateEnum
CREATE TYPE "State" AS ENUM ('pending', 'running', 'completed', 'quarantined');

-- CreateTable
CREATE TABLE "Catalog" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Catalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Technique" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "block" INTEGER NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "phase" TEXT NOT NULL,
    "mandatory" BOOLEAN NOT NULL,
    "search" TEXT NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "Technique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Video" (
    "id" TEXT NOT NULL,

    CONSTRAINT "Video_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TechniqueVideo" (
    "techniqueId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "TechniqueVideo_pkey" PRIMARY KEY ("techniqueId","videoId")
);

-- CreateTable
CREATE TABLE "Question" (
    "id" TEXT NOT NULL,
    "techniqueId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "options" TEXT[],
    "correct" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Link" (
    "sourceId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "Link_pkey" PRIMARY KEY ("sourceId","targetId","kind")
);

-- CreateTable
CREATE TABLE "Training" (
    "uid" TEXT NOT NULL,
    "id" UUID NOT NULL,
    "date" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "notes" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Training_pkey" PRIMARY KEY ("uid","id")
);

-- CreateTable
CREATE TABLE "Submission" (
    "uid" TEXT NOT NULL,
    "trainingId" UUID NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "techniqueId" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "position" TEXT,

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("uid","trainingId","ordinal")
);

-- CreateTable
CREATE TABLE "Attempt" (
    "uid" TEXT NOT NULL,
    "id" UUID NOT NULL,
    "techniqueId" TEXT NOT NULL,
    "revision" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "score" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "feedback" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Attempt_pkey" PRIMARY KEY ("uid","id")
);

-- CreateTable
CREATE TABLE "Operation" (
    "uid" TEXT NOT NULL,
    "id" UUID NOT NULL,
    "digest" TEXT NOT NULL,
    "trainingId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Operation_pkey" PRIMARY KEY ("uid","id")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" UUID NOT NULL,
    "videoId" TEXT NOT NULL,
    "revision" TEXT NOT NULL,
    "stage" "Stage" NOT NULL DEFAULT 'youtube',
    "state" "State" NOT NULL DEFAULT 'pending',
    "due" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tries" INTEGER NOT NULL DEFAULT 0,
    "lease" TEXT,
    "metadata" JSONB,
    "analysis" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Decision" (
    "id" SERIAL NOT NULL,
    "jobId" UUID NOT NULL,
    "stage" "Stage" NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usage" (
    "id" SERIAL NOT NULL,
    "jobId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "reserved" INTEGER NOT NULL,
    "actual" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Technique_block_id_idx" ON "Technique"("block", "id");

-- CreateIndex
CREATE INDEX "TechniqueVideo_videoId_idx" ON "TechniqueVideo"("videoId");

-- CreateIndex
CREATE UNIQUE INDEX "Question_techniqueId_ordinal_key" ON "Question"("techniqueId", "ordinal");

-- CreateIndex
CREATE INDEX "Link_targetId_idx" ON "Link"("targetId");

-- CreateIndex
CREATE INDEX "Training_uid_date_idx" ON "Training"("uid", "date");

-- CreateIndex
CREATE INDEX "Attempt_uid_techniqueId_createdAt_idx" ON "Attempt"("uid", "techniqueId", "createdAt");

-- CreateIndex
CREATE INDEX "Job_state_due_idx" ON "Job"("state", "due");

-- CreateIndex
CREATE UNIQUE INDEX "Job_videoId_revision_key" ON "Job"("videoId", "revision");

-- CreateIndex
CREATE INDEX "Usage_provider_createdAt_idx" ON "Usage"("provider", "createdAt");

-- AddForeignKey
ALTER TABLE "TechniqueVideo" ADD CONSTRAINT "TechniqueVideo_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TechniqueVideo" ADD CONSTRAINT "TechniqueVideo_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Link" ADD CONSTRAINT "Link_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Link" ADD CONSTRAINT "Link_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_uid_trainingId_fkey" FOREIGN KEY ("uid", "trainingId") REFERENCES "Training"("uid", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Usage" ADD CONSTRAINT "Usage_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Question" ADD CONSTRAINT valid_options CHECK ("correct" >= 0 AND "correct" < cardinality("options") AND cardinality("options") = 4);
ALTER TABLE "Submission" ADD CONSTRAINT valid_side CHECK ("side" IN ('applied','received'));
ALTER TABLE "Training" ADD CONSTRAINT valid_session CHECK ("version" > 0 AND "durationMinutes" BETWEEN 1 AND 1440);
