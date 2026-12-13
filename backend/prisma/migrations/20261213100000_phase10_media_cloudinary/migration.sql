-- Phase 10: Cloudinary Media Integration
-- Applied: 2026-12-13
-- Safe: adds new enum and new table only

CREATE TYPE "media_purpose" AS ENUM (
  'FARMER_PROFILE',
  'STAFF_PROFILE',
  'PROGRAMME_MEDIA',
  'ADVISORY_MEDIA',
  'FIELD_OBSERVATION',
  'EXTENSION_VISIT_EVIDENCE',
  'ANNOUNCEMENT_MEDIA',
  'OTHER'
);

CREATE TABLE "media_records" (
    "id"                   TEXT NOT NULL,
    "public_id"            TEXT NOT NULL,
    "secure_url"           TEXT NOT NULL,
    "resource_type"        TEXT NOT NULL DEFAULT 'image',
    "format"               TEXT NOT NULL,
    "original_filename"    TEXT,
    "bytes"                INTEGER NOT NULL,
    "width"                INTEGER,
    "height"               INTEGER,
    "purpose"              "media_purpose" NOT NULL,
    "folder"               TEXT NOT NULL,
    "uploaded_by_id"       TEXT NOT NULL,
    "resource_entity_type" TEXT,
    "resource_entity_id"   TEXT,
    "is_deleted"           BOOLEAN NOT NULL DEFAULT false,
    "deleted_at"           TIMESTAMP(3),
    "created_at"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"           TIMESTAMP(3) NOT NULL,

    CONSTRAINT "media_records_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "media_records_public_id_key" ON "media_records"("public_id");
CREATE INDEX "media_records_uploaded_by_id_idx" ON "media_records"("uploaded_by_id");
CREATE INDEX "media_records_purpose_idx" ON "media_records"("purpose");
CREATE INDEX "media_records_resource_entity_idx" ON "media_records"("resource_entity_type", "resource_entity_id");
CREATE INDEX "media_records_is_deleted_idx" ON "media_records"("is_deleted");
CREATE INDEX "media_records_created_at_idx" ON "media_records"("created_at");

ALTER TABLE "media_records"
  ADD CONSTRAINT "media_records_uploaded_by_id_fkey"
  FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
