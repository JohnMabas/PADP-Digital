-- CreateEnum
CREATE TYPE "programme_lifecycle_status" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "programme_category" AS ENUM ('FARMER_TRAINING', 'AGRICULTURAL_EXTENSION', 'CROP_PRODUCTION_DEVELOPMENT', 'FARMER_EDUCATION', 'CLIMATE_SMART_AGRICULTURE', 'AGRICULTURAL_DEMONSTRATION', 'YOUTH_AGRICULTURAL_DEVELOPMENT', 'WOMEN_FARMER_DEVELOPMENT', 'COMMUNITY_AGRICULTURAL_DEVELOPMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "beneficiary_lifecycle_status" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'ACTIVE', 'COMPLETED', 'WITHDRAWN', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "registration_source" AS ENUM ('OFFICER_ASSISTED', 'FARMER_APPLICATION', 'ADMINISTRATIVE', 'BULK_IMPORT');

-- CreateEnum
CREATE TYPE "eligibility_result" AS ENUM ('ELIGIBLE', 'INELIGIBLE', 'REQUIRES_REVIEW');

-- CreateEnum
CREATE TYPE "application_status" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REQUIRES_INFORMATION', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "activity_type" AS ENUM ('FARMER_TRAINING', 'AGRICULTURAL_DEMONSTRATION', 'WORKSHOP', 'COMMUNITY_MEETING', 'FIELD_DEMONSTRATION', 'EXTENSION_SESSION', 'OTHER');

-- CreateEnum
CREATE TYPE "activity_status" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "attendance_status" AS ENUM ('PRESENT', 'ABSENT', 'EXCUSED', 'PENDING');

-- CreateEnum
CREATE TYPE "outcome_category" AS ENUM ('TRAINING_COMPLETED', 'DEMONSTRATION_PARTICIPATION', 'PRACTICE_ADOPTION', 'ACTIVITY_COMPLETION', 'SKILL_ACQUISITION', 'OTHER');

-- AlterTable
ALTER TABLE "programme_beneficiaries" ADD COLUMN     "application_id" TEXT,
ADD COLUMN     "beneficiary_ref" TEXT,
ADD COLUMN     "eligibility_status" "eligibility_result",
ADD COLUMN     "lifecycle_status" "beneficiary_lifecycle_status" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "registration_source" "registration_source" NOT NULL DEFAULT 'OFFICER_ASSISTED',
ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "verification_status" "verification_status" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "verified_at" TIMESTAMP(3),
ADD COLUMN     "verified_by_id" TEXT;

-- AlterTable
ALTER TABLE "programmes" ADD COLUMN     "application_close_date" TIMESTAMP(3),
ADD COLUMN     "application_open_date" TIMESTAMP(3),
ADD COLUMN     "applications_open" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "category" "programme_category",
ADD COLUMN     "expected_outcomes" TEXT,
ADD COLUMN     "implementation_notes" TEXT,
ADD COLUMN     "lifecycle_status" "programme_lifecycle_status" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "monitoring_requirements" TEXT,
ADD COLUMN     "objectives" TEXT,
ADD COLUMN     "programme_ref" TEXT,
ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by_id" TEXT,
ADD COLUMN     "submitted_at" TIMESTAMP(3),
ADD COLUMN     "submitted_by_id" TEXT,
ADD COLUMN     "target_beneficiary_count" INTEGER;

-- CreateTable
CREATE TABLE "programme_geographical_targets" (
    "id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "zone_id" TEXT,
    "block_id" TEXT,
    "cell_id" TEXT,
    "village_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_geographical_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_eligibility_criteria" (
    "id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "require_verified_farmer" BOOLEAN NOT NULL DEFAULT false,
    "min_farm_size_ha" DECIMAL(10,4),
    "max_farm_size_ha" DECIMAL(10,4),
    "required_zone_ids" JSONB,
    "required_cell_ids" JSONB,
    "required_crop_codes" JSONB,
    "required_group_ids" JSONB,
    "additional_requirements" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_eligibility_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_approval_history" (
    "id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "from_status" TEXT NOT NULL,
    "to_status" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programme_approval_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_applications" (
    "id" TEXT NOT NULL,
    "application_ref" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "submitted_by_id" TEXT NOT NULL,
    "status" "application_status" NOT NULL DEFAULT 'DRAFT',
    "eligibility_result" "eligibility_result",
    "eligibility_notes" TEXT,
    "responses" JSONB,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "decision_reason" TEXT,
    "submitted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "beneficiary_verification_history" (
    "id" TEXT NOT NULL,
    "beneficiary_id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "beneficiary_verification_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_activities" (
    "id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "activity_type" "activity_type" NOT NULL DEFAULT 'OTHER',
    "status" "activity_status" NOT NULL DEFAULT 'PLANNED',
    "scheduled_date" TIMESTAMP(3) NOT NULL,
    "actual_date" TIMESTAMP(3),
    "location" TEXT,
    "officer_id" TEXT NOT NULL,
    "notes" TEXT,
    "outcomes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_attendance" (
    "id" TEXT NOT NULL,
    "activity_id" TEXT NOT NULL,
    "beneficiary_id" TEXT NOT NULL,
    "status" "attendance_status" NOT NULL DEFAULT 'PENDING',
    "attendance_date" TIMESTAMP(3),
    "recorded_by_id" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_outcomes" (
    "id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "beneficiary_id" TEXT NOT NULL,
    "activity_id" TEXT,
    "category" "outcome_category" NOT NULL DEFAULT 'OTHER',
    "description" TEXT NOT NULL,
    "outcome_date" TIMESTAMP(3) NOT NULL,
    "recorded_by_id" TEXT NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_by_id" TEXT,
    "evidence_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_outcomes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "programme_geographical_targets_programme_id_idx" ON "programme_geographical_targets"("programme_id");

-- CreateIndex
CREATE INDEX "programme_geographical_targets_zone_id_idx" ON "programme_geographical_targets"("zone_id");

-- CreateIndex
CREATE INDEX "programme_geographical_targets_block_id_idx" ON "programme_geographical_targets"("block_id");

-- CreateIndex
CREATE INDEX "programme_geographical_targets_cell_id_idx" ON "programme_geographical_targets"("cell_id");

-- CreateIndex
CREATE UNIQUE INDEX "programme_eligibility_criteria_programme_id_key" ON "programme_eligibility_criteria"("programme_id");

-- CreateIndex
CREATE INDEX "programme_approval_history_programme_id_idx" ON "programme_approval_history"("programme_id");

-- CreateIndex
CREATE INDEX "programme_approval_history_actor_id_idx" ON "programme_approval_history"("actor_id");

-- CreateIndex
CREATE INDEX "programme_approval_history_created_at_idx" ON "programme_approval_history"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "programme_applications_application_ref_key" ON "programme_applications"("application_ref");

-- CreateIndex
CREATE INDEX "programme_applications_application_ref_idx" ON "programme_applications"("application_ref");

-- CreateIndex
CREATE INDEX "programme_applications_programme_id_idx" ON "programme_applications"("programme_id");

-- CreateIndex
CREATE INDEX "programme_applications_farmer_id_idx" ON "programme_applications"("farmer_id");

-- CreateIndex
CREATE INDEX "programme_applications_submitted_by_id_idx" ON "programme_applications"("submitted_by_id");

-- CreateIndex
CREATE INDEX "programme_applications_status_idx" ON "programme_applications"("status");

-- CreateIndex
CREATE INDEX "programme_applications_created_at_idx" ON "programme_applications"("created_at");

-- CreateIndex
CREATE INDEX "beneficiary_verification_history_beneficiary_id_idx" ON "beneficiary_verification_history"("beneficiary_id");

-- CreateIndex
CREATE INDEX "beneficiary_verification_history_created_at_idx" ON "beneficiary_verification_history"("created_at");

-- CreateIndex
CREATE INDEX "programme_activities_programme_id_idx" ON "programme_activities"("programme_id");

-- CreateIndex
CREATE INDEX "programme_activities_officer_id_idx" ON "programme_activities"("officer_id");

-- CreateIndex
CREATE INDEX "programme_activities_status_idx" ON "programme_activities"("status");

-- CreateIndex
CREATE INDEX "programme_activities_scheduled_date_idx" ON "programme_activities"("scheduled_date");

-- CreateIndex
CREATE INDEX "programme_attendance_activity_id_idx" ON "programme_attendance"("activity_id");

-- CreateIndex
CREATE INDEX "programme_attendance_beneficiary_id_idx" ON "programme_attendance"("beneficiary_id");

-- CreateIndex
CREATE INDEX "programme_attendance_status_idx" ON "programme_attendance"("status");

-- CreateIndex
CREATE UNIQUE INDEX "programme_attendance_activity_id_beneficiary_id_key" ON "programme_attendance"("activity_id", "beneficiary_id");

-- CreateIndex
CREATE INDEX "programme_outcomes_programme_id_idx" ON "programme_outcomes"("programme_id");

-- CreateIndex
CREATE INDEX "programme_outcomes_beneficiary_id_idx" ON "programme_outcomes"("beneficiary_id");

-- CreateIndex
CREATE INDEX "programme_outcomes_activity_id_idx" ON "programme_outcomes"("activity_id");

-- CreateIndex
CREATE INDEX "programme_outcomes_recorded_by_id_idx" ON "programme_outcomes"("recorded_by_id");

-- CreateIndex
CREATE INDEX "programme_outcomes_outcome_date_idx" ON "programme_outcomes"("outcome_date");

-- CreateIndex
CREATE UNIQUE INDEX "programme_beneficiaries_beneficiary_ref_key" ON "programme_beneficiaries"("beneficiary_ref");

-- CreateIndex
CREATE UNIQUE INDEX "programme_beneficiaries_application_id_key" ON "programme_beneficiaries"("application_id");

-- CreateIndex
CREATE INDEX "programme_beneficiaries_lifecycle_status_idx" ON "programme_beneficiaries"("lifecycle_status");

-- CreateIndex
CREATE INDEX "programme_beneficiaries_verification_status_idx" ON "programme_beneficiaries"("verification_status");

-- CreateIndex
CREATE UNIQUE INDEX "programmes_programme_ref_key" ON "programmes"("programme_ref");

-- CreateIndex
CREATE INDEX "programmes_lifecycle_status_idx" ON "programmes"("lifecycle_status");

-- CreateIndex
CREATE INDEX "programmes_programme_ref_idx" ON "programmes"("programme_ref");

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_beneficiaries" ADD CONSTRAINT "programme_beneficiaries_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_beneficiaries" ADD CONSTRAINT "programme_beneficiaries_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "programme_applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_geographical_targets" ADD CONSTRAINT "programme_geographical_targets_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_geographical_targets" ADD CONSTRAINT "programme_geographical_targets_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_geographical_targets" ADD CONSTRAINT "programme_geographical_targets_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "blocks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_geographical_targets" ADD CONSTRAINT "programme_geographical_targets_cell_id_fkey" FOREIGN KEY ("cell_id") REFERENCES "cells"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_eligibility_criteria" ADD CONSTRAINT "programme_eligibility_criteria_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_approval_history" ADD CONSTRAINT "programme_approval_history_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_applications" ADD CONSTRAINT "programme_applications_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_applications" ADD CONSTRAINT "programme_applications_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_applications" ADD CONSTRAINT "programme_applications_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_applications" ADD CONSTRAINT "programme_applications_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "beneficiary_verification_history" ADD CONSTRAINT "beneficiary_verification_history_beneficiary_id_fkey" FOREIGN KEY ("beneficiary_id") REFERENCES "programme_beneficiaries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_activities" ADD CONSTRAINT "programme_activities_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_activities" ADD CONSTRAINT "programme_activities_officer_id_fkey" FOREIGN KEY ("officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_attendance" ADD CONSTRAINT "programme_attendance_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "programme_activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_attendance" ADD CONSTRAINT "programme_attendance_beneficiary_id_fkey" FOREIGN KEY ("beneficiary_id") REFERENCES "programme_beneficiaries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_attendance" ADD CONSTRAINT "programme_attendance_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_outcomes" ADD CONSTRAINT "programme_outcomes_beneficiary_id_fkey" FOREIGN KEY ("beneficiary_id") REFERENCES "programme_beneficiaries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_outcomes" ADD CONSTRAINT "programme_outcomes_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "programme_activities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_outcomes" ADD CONSTRAINT "programme_outcomes_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_outcomes" ADD CONSTRAINT "programme_outcomes_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

