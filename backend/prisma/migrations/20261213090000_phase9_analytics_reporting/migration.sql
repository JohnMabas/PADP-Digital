-- Phase 9: Dashboard Analytics and Reporting
-- Applied: 2026-12-13
-- Safe: adds indexes, new enum, and new ReportExport table only

-- ---------------------------------------------------------------------------
-- New enum
-- ---------------------------------------------------------------------------

CREATE TYPE "report_export_status" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'EXPIRED');

-- ---------------------------------------------------------------------------
-- Missing analytics indexes on farmers table
-- ---------------------------------------------------------------------------

CREATE INDEX "farmers_created_at_idx" ON "farmers"("created_at");
CREATE INDEX "farmers_registration_date_idx" ON "farmers"("registration_date");

-- ---------------------------------------------------------------------------
-- report_exports table
-- ---------------------------------------------------------------------------

CREATE TABLE "report_exports" (
    "id" TEXT NOT NULL,
    "requested_by_id" TEXT NOT NULL,
    "report_type" TEXT NOT NULL,
    "export_format" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "status" "report_export_status" NOT NULL DEFAULT 'PENDING',
    "file_ref" TEXT,
    "row_count" INTEGER,
    "failure_reason" TEXT,
    "completed_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_exports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "report_exports_requested_by_id_idx" ON "report_exports"("requested_by_id");
CREATE INDEX "report_exports_report_type_idx" ON "report_exports"("report_type");
CREATE INDEX "report_exports_status_idx" ON "report_exports"("status");
CREATE INDEX "report_exports_created_at_idx" ON "report_exports"("created_at");
CREATE INDEX "report_exports_expires_at_idx" ON "report_exports"("expires_at");

ALTER TABLE "report_exports"
  ADD CONSTRAINT "report_exports_requested_by_id_fkey"
  FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
