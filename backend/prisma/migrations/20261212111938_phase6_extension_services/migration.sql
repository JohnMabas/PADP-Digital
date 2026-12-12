-- Phase 6: Extension Services Management
-- Applied: 2026-12-12
--
-- Strategy for NOT NULL columns on existing extension_visits rows:
--   visit_reference: backfilled with PADP-VIS- + gen_random_uuid() substring
--   created_by_id:   backfilled from officer_id (best available default)

-- CreateEnum
CREATE TYPE "visit_status" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'RESCHEDULED');

-- CreateEnum
CREATE TYPE "observation_category" AS ENUM ('PEST_PROBLEM', 'CROP_DISEASE', 'SOIL_CONDITION', 'WATER_IRRIGATION', 'WEED_MANAGEMENT', 'CROP_GROWTH', 'WEATHER_CHALLENGE', 'FARM_MANAGEMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "observation_severity" AS ENUM ('LOW', 'MODERATE', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "recommendation_status" AS ENUM ('PROVIDED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'NOT_IMPLEMENTED', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "recommendation_category" AS ENUM ('CROP_PRODUCTION', 'PEST_MANAGEMENT', 'DISEASE_CONTROL', 'SOIL_MANAGEMENT', 'IRRIGATION', 'FARM_MANAGEMENT', 'HARVEST_POST_HARVEST', 'OTHER');

-- CreateEnum
CREATE TYPE "enquiry_priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "enquiry_status" AS ENUM ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESPONDED', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "enquiry_category" AS ENUM ('CROP_PRODUCTION', 'PEST_MANAGEMENT', 'PLANT_DISEASE', 'SOIL_MANAGEMENT', 'IRRIGATION', 'LIVESTOCK', 'FARM_MANAGEMENT', 'WEATHER_CHALLENGES', 'OTHER');

-- CreateEnum
CREATE TYPE "advisory_lifecycle_status" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "advisory_category" AS ENUM ('CROP_PRODUCTION', 'PEST_DISEASE_PREVENTION', 'SOIL_MANAGEMENT', 'IRRIGATION_WATER', 'WEATHER_GUIDANCE', 'FARM_MANAGEMENT', 'HARVEST_POST_HARVEST', 'OTHER');

-- CreateEnum
CREATE TYPE "ext_follow_up_status" AS ENUM ('PENDING', 'SCHEDULED', 'COMPLETED', 'OVERDUE', 'CANCELLED', 'RESCHEDULED');

-- AlterTable advisories (all nullable or have defaults — safe)
ALTER TABLE "advisories"
  ADD COLUMN "advisory_ref" TEXT,
  ADD COLUMN "category" "advisory_category",
  ADD COLUMN "expires_at" TIMESTAMP(3),
  ADD COLUMN "lifecycle_status" "advisory_lifecycle_status" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "media_url" TEXT,
  ADD COLUMN "rejection_reason" TEXT,
  ADD COLUMN "reviewed_at" TIMESTAMP(3),
  ADD COLUMN "reviewed_by_id" TEXT,
  ADD COLUMN "target_audience" TEXT;

-- AlterTable extension_visits
-- Step 1: Add nullable first
ALTER TABLE "extension_visits"
  ADD COLUMN "activities_discussed" TEXT,
  ADD COLUMN "created_by_id" TEXT,
  ADD COLUMN "crops_observed" TEXT,
  ADD COLUMN "farm_condition" TEXT,
  ADD COLUMN "farmer_challenges" TEXT,
  ADD COLUMN "original_visit_date" TIMESTAMP(3),
  ADD COLUMN "problems_identified" TEXT,
  ADD COLUMN "remarks" TEXT,
  ADD COLUMN "visit_reference" TEXT,
  ADD COLUMN "visit_status" "visit_status" NOT NULL DEFAULT 'PLANNED';

-- Step 2: Backfill NOT NULL columns from existing data
UPDATE "extension_visits"
  SET "visit_reference" = 'PADP-VIS-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 8))
  WHERE "visit_reference" IS NULL;

UPDATE "extension_visits"
  SET "created_by_id" = "officer_id"
  WHERE "created_by_id" IS NULL;

-- Step 3: Apply NOT NULL constraints
ALTER TABLE "extension_visits"
  ALTER COLUMN "visit_reference" SET NOT NULL,
  ALTER COLUMN "created_by_id" SET NOT NULL;

-- CreateTable field_observations
CREATE TABLE "field_observations" (
    "id" TEXT NOT NULL,
    "visit_id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "farm_id" TEXT,
    "officer_id" TEXT NOT NULL,
    "category" "observation_category" NOT NULL,
    "description" TEXT NOT NULL,
    "crop_involved" TEXT,
    "severity" "observation_severity",
    "observed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "image_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "field_observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable extension_recommendations
CREATE TABLE "extension_recommendations" (
    "id" TEXT NOT NULL,
    "recommendation_ref" TEXT NOT NULL,
    "visit_id" TEXT,
    "observation_id" TEXT,
    "enquiry_id" TEXT,
    "farmer_id" TEXT NOT NULL,
    "officer_id" TEXT NOT NULL,
    "category" "recommendation_category" NOT NULL DEFAULT 'CROP_PRODUCTION',
    "title" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "status" "recommendation_status" NOT NULL DEFAULT 'PROVIDED',
    "expected_action_date" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "extension_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable farmer_enquiries
CREATE TABLE "farmer_enquiries" (
    "id" TEXT NOT NULL,
    "enquiry_ref" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "farm_id" TEXT,
    "submitted_by_id" TEXT NOT NULL,
    "assigned_to_id" TEXT,
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "enquiry_category" NOT NULL DEFAULT 'CROP_PRODUCTION',
    "priority" "enquiry_priority" NOT NULL DEFAULT 'NORMAL',
    "status" "enquiry_status" NOT NULL DEFAULT 'OPEN',
    "response_text" TEXT,
    "response_by_id" TEXT,
    "response_at" TIMESTAMP(3),
    "resolution_notes" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "farmer_enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable enquiry_assignment_history
CREATE TABLE "enquiry_assignment_history" (
    "id" TEXT NOT NULL,
    "enquiry_id" TEXT NOT NULL,
    "from_officer_id" TEXT,
    "to_officer_id" TEXT NOT NULL,
    "assigned_by_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "enquiry_assignment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable extension_follow_ups
CREATE TABLE "extension_follow_ups" (
    "id" TEXT NOT NULL,
    "follow_up_ref" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "visit_id" TEXT,
    "observation_id" TEXT,
    "recommendation_id" TEXT,
    "enquiry_id" TEXT,
    "officer_id" TEXT NOT NULL,
    "scheduled_date" TIMESTAMP(3) NOT NULL,
    "purpose" TEXT,
    "status" "ext_follow_up_status" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "outcome" TEXT,
    "completed_at" TIMESTAMP(3),
    "previous_scheduled_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "extension_follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateIndexes
CREATE INDEX "field_observations_visit_id_idx" ON "field_observations"("visit_id");
CREATE INDEX "field_observations_farmer_id_idx" ON "field_observations"("farmer_id");
CREATE INDEX "field_observations_farm_id_idx" ON "field_observations"("farm_id");
CREATE INDEX "field_observations_officer_id_idx" ON "field_observations"("officer_id");
CREATE INDEX "field_observations_category_idx" ON "field_observations"("category");
CREATE INDEX "field_observations_observed_at_idx" ON "field_observations"("observed_at");

CREATE UNIQUE INDEX "extension_recommendations_recommendation_ref_key" ON "extension_recommendations"("recommendation_ref");
CREATE INDEX "extension_recommendations_recommendation_ref_idx" ON "extension_recommendations"("recommendation_ref");
CREATE INDEX "extension_recommendations_visit_id_idx" ON "extension_recommendations"("visit_id");
CREATE INDEX "extension_recommendations_observation_id_idx" ON "extension_recommendations"("observation_id");
CREATE INDEX "extension_recommendations_enquiry_id_idx" ON "extension_recommendations"("enquiry_id");
CREATE INDEX "extension_recommendations_farmer_id_idx" ON "extension_recommendations"("farmer_id");
CREATE INDEX "extension_recommendations_officer_id_idx" ON "extension_recommendations"("officer_id");
CREATE INDEX "extension_recommendations_status_idx" ON "extension_recommendations"("status");

CREATE UNIQUE INDEX "farmer_enquiries_enquiry_ref_key" ON "farmer_enquiries"("enquiry_ref");
CREATE INDEX "farmer_enquiries_enquiry_ref_idx" ON "farmer_enquiries"("enquiry_ref");
CREATE INDEX "farmer_enquiries_farmer_id_idx" ON "farmer_enquiries"("farmer_id");
CREATE INDEX "farmer_enquiries_farm_id_idx" ON "farmer_enquiries"("farm_id");
CREATE INDEX "farmer_enquiries_submitted_by_id_idx" ON "farmer_enquiries"("submitted_by_id");
CREATE INDEX "farmer_enquiries_assigned_to_id_idx" ON "farmer_enquiries"("assigned_to_id");
CREATE INDEX "farmer_enquiries_status_idx" ON "farmer_enquiries"("status");
CREATE INDEX "farmer_enquiries_priority_idx" ON "farmer_enquiries"("priority");
CREATE INDEX "farmer_enquiries_category_idx" ON "farmer_enquiries"("category");
CREATE INDEX "farmer_enquiries_created_at_idx" ON "farmer_enquiries"("created_at");

CREATE INDEX "enquiry_assignment_history_enquiry_id_idx" ON "enquiry_assignment_history"("enquiry_id");
CREATE INDEX "enquiry_assignment_history_to_officer_id_idx" ON "enquiry_assignment_history"("to_officer_id");
CREATE INDEX "enquiry_assignment_history_assigned_at_idx" ON "enquiry_assignment_history"("assigned_at");

CREATE UNIQUE INDEX "extension_follow_ups_follow_up_ref_key" ON "extension_follow_ups"("follow_up_ref");
CREATE INDEX "extension_follow_ups_follow_up_ref_idx" ON "extension_follow_ups"("follow_up_ref");
CREATE INDEX "extension_follow_ups_farmer_id_idx" ON "extension_follow_ups"("farmer_id");
CREATE INDEX "extension_follow_ups_visit_id_idx" ON "extension_follow_ups"("visit_id");
CREATE INDEX "extension_follow_ups_officer_id_idx" ON "extension_follow_ups"("officer_id");
CREATE INDEX "extension_follow_ups_status_idx" ON "extension_follow_ups"("status");
CREATE INDEX "extension_follow_ups_scheduled_date_idx" ON "extension_follow_ups"("scheduled_date");

CREATE UNIQUE INDEX "advisories_advisory_ref_key" ON "advisories"("advisory_ref");
CREATE INDEX "advisories_reviewed_by_id_idx" ON "advisories"("reviewed_by_id");
CREATE INDEX "advisories_lifecycle_status_idx" ON "advisories"("lifecycle_status");
CREATE INDEX "advisories_expires_at_idx" ON "advisories"("expires_at");

CREATE UNIQUE INDEX "extension_visits_visit_reference_key" ON "extension_visits"("visit_reference");
CREATE INDEX "extension_visits_visit_reference_idx" ON "extension_visits"("visit_reference");
CREATE INDEX "extension_visits_visit_status_idx" ON "extension_visits"("visit_status");

-- AddForeignKeys
ALTER TABLE "extension_visits" ADD CONSTRAINT "extension_visits_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "advisories" ADD CONSTRAINT "advisories_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "field_observations" ADD CONSTRAINT "field_observations_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "extension_visits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "field_observations" ADD CONSTRAINT "field_observations_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "field_observations" ADD CONSTRAINT "field_observations_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "field_observations" ADD CONSTRAINT "field_observations_officer_id_fkey" FOREIGN KEY ("officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "extension_recommendations" ADD CONSTRAINT "extension_recommendations_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "extension_visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "extension_recommendations" ADD CONSTRAINT "extension_recommendations_observation_id_fkey" FOREIGN KEY ("observation_id") REFERENCES "field_observations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "extension_recommendations" ADD CONSTRAINT "extension_recommendations_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "farmer_enquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "extension_recommendations" ADD CONSTRAINT "extension_recommendations_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "extension_recommendations" ADD CONSTRAINT "extension_recommendations_officer_id_fkey" FOREIGN KEY ("officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "farmer_enquiries" ADD CONSTRAINT "farmer_enquiries_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "farmer_enquiries" ADD CONSTRAINT "farmer_enquiries_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "farmer_enquiries" ADD CONSTRAINT "farmer_enquiries_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "farmer_enquiries" ADD CONSTRAINT "farmer_enquiries_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "farmer_enquiries" ADD CONSTRAINT "farmer_enquiries_response_by_id_fkey" FOREIGN KEY ("response_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "enquiry_assignment_history" ADD CONSTRAINT "enquiry_assignment_history_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "farmer_enquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "extension_follow_ups" ADD CONSTRAINT "extension_follow_ups_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "extension_follow_ups" ADD CONSTRAINT "extension_follow_ups_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "extension_visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "extension_follow_ups" ADD CONSTRAINT "extension_follow_ups_observation_id_fkey" FOREIGN KEY ("observation_id") REFERENCES "field_observations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "extension_follow_ups" ADD CONSTRAINT "extension_follow_ups_recommendation_id_fkey" FOREIGN KEY ("recommendation_id") REFERENCES "extension_recommendations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "extension_follow_ups" ADD CONSTRAINT "extension_follow_ups_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "farmer_enquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "extension_follow_ups" ADD CONSTRAINT "extension_follow_ups_officer_id_fkey" FOREIGN KEY ("officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
