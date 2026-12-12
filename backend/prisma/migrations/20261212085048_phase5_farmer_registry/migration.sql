-- CreateEnum
CREATE TYPE "registration_status" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'INACTIVE', 'FLAGGED');

-- CreateEnum
CREATE TYPE "land_size_unit" AS ENUM ('HECTARES', 'ACRES', 'PLOTS', 'OTHER');

-- CreateEnum
CREATE TYPE "crop_category" AS ENUM ('CEREAL', 'LEGUME', 'TUBER', 'VEGETABLE', 'FRUIT', 'CASH_CROP', 'TREE_CROP', 'SPICE', 'OTHER');

-- CreateEnum
CREATE TYPE "duplicate_match_type" AS ENUM ('EXACT', 'POSSIBLE', 'WEAK');

-- CreateEnum
CREATE TYPE "duplicate_review_status" AS ENUM ('PENDING', 'CONFIRMED_DUPLICATE', 'CONFIRMED_UNIQUE');

-- AlterTable
ALTER TABLE "farmer_group_members" ADD COLUMN     "created_by_id" TEXT;

-- AlterTable
ALTER TABLE "farmers" ADD COLUMN     "registration_date" TIMESTAMP(3),
ADD COLUMN     "registration_status" "registration_status" NOT NULL DEFAULT 'PENDING_REVIEW';

-- AlterTable
ALTER TABLE "farms" ADD COLUMN     "farming_activities" TEXT,
ADD COLUMN     "land_size_unit" "land_size_unit" NOT NULL DEFAULT 'HECTARES';

-- CreateTable
CREATE TABLE "crops" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "category" "crop_category" NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_crops" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "crop_id" TEXT NOT NULL,
    "cultivated_area_ha" DECIMAL(10,4),
    "area_unit" "land_size_unit" NOT NULL DEFAULT 'HECTARES',
    "planting_season" TEXT,
    "production_period" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farm_crops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_history" (
    "id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "changed_by_id" TEXT NOT NULL,
    "changed_fields" JSONB NOT NULL,
    "previous_values" JSONB NOT NULL,
    "change_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "farmer_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "duplicate_reviews" (
    "id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "matched_farmer_id" TEXT NOT NULL,
    "match_type" "duplicate_match_type" NOT NULL,
    "matched_fields" JSONB,
    "status" "duplicate_review_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "duplicate_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "crops_name_key" ON "crops"("name");

-- CreateIndex
CREATE UNIQUE INDEX "crops_code_key" ON "crops"("code");

-- CreateIndex
CREATE INDEX "crops_category_idx" ON "crops"("category");

-- CreateIndex
CREATE INDEX "crops_is_active_idx" ON "crops"("is_active");

-- CreateIndex
CREATE INDEX "farm_crops_farm_id_idx" ON "farm_crops"("farm_id");

-- CreateIndex
CREATE INDEX "farm_crops_crop_id_idx" ON "farm_crops"("crop_id");

-- CreateIndex
CREATE UNIQUE INDEX "farm_crops_farm_id_crop_id_key" ON "farm_crops"("farm_id", "crop_id");

-- CreateIndex
CREATE INDEX "farmer_history_farmer_id_idx" ON "farmer_history"("farmer_id");

-- CreateIndex
CREATE INDEX "farmer_history_changed_by_id_idx" ON "farmer_history"("changed_by_id");

-- CreateIndex
CREATE INDEX "farmer_history_created_at_idx" ON "farmer_history"("created_at");

-- CreateIndex
CREATE INDEX "duplicate_reviews_farmer_id_idx" ON "duplicate_reviews"("farmer_id");

-- CreateIndex
CREATE INDEX "duplicate_reviews_matched_farmer_id_idx" ON "duplicate_reviews"("matched_farmer_id");

-- CreateIndex
CREATE INDEX "duplicate_reviews_status_idx" ON "duplicate_reviews"("status");

-- CreateIndex
CREATE INDEX "duplicate_reviews_match_type_idx" ON "duplicate_reviews"("match_type");

-- CreateIndex
CREATE INDEX "farmers_registration_status_idx" ON "farmers"("registration_status");

-- AddForeignKey
ALTER TABLE "farm_crops" ADD CONSTRAINT "farm_crops_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_crops" ADD CONSTRAINT "farm_crops_crop_id_fkey" FOREIGN KEY ("crop_id") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_history" ADD CONSTRAINT "farmer_history_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duplicate_reviews" ADD CONSTRAINT "duplicate_reviews_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duplicate_reviews" ADD CONSTRAINT "duplicate_reviews_matched_farmer_id_fkey" FOREIGN KEY ("matched_farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
