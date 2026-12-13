-- Phase 13: Farmer Customer Care System
-- Applied: 2026-12-13
-- Safe: adds new enum values, extends support_tickets, adds new tables

-- ---------------------------------------------------------------------------
-- Extend existing enums
-- ---------------------------------------------------------------------------
ALTER TYPE "ticket_status" ADD VALUE IF NOT EXISTS 'WAITING_FOR_FARMER';
ALTER TYPE "ticket_status" ADD VALUE IF NOT EXISTS 'WAITING_FOR_DEPARTMENT';
ALTER TYPE "ticket_status" ADD VALUE IF NOT EXISTS 'REOPENED';
ALTER TYPE "ticket_channel" ADD VALUE IF NOT EXISTS 'WEB';
ALTER TYPE "ticket_channel" ADD VALUE IF NOT EXISTS 'EMAIL';
ALTER TYPE "ticket_channel" ADD VALUE IF NOT EXISTS 'ADMIN_CREATED';
ALTER TYPE "ticket_channel" ADD VALUE IF NOT EXISTS 'STAFF_ASSISTED';

-- ---------------------------------------------------------------------------
-- New enums
-- ---------------------------------------------------------------------------
CREATE TYPE "ticket_message_type" AS ENUM ('FARMER_RESPONSE','STAFF_INTERNAL_NOTE','DEPARTMENT_RESPONSE','SYSTEM_MESSAGE');
CREATE TYPE "escalation_status" AS ENUM ('OPEN','ACKNOWLEDGED','RESOLVED');

-- ---------------------------------------------------------------------------
-- Extend support_tickets table
-- ---------------------------------------------------------------------------
ALTER TABLE "support_tickets"
  ADD COLUMN IF NOT EXISTS "category_id"          TEXT,
  ADD COLUMN IF NOT EXISTS "department_id"         TEXT,
  ADD COLUMN IF NOT EXISTS "zone_id"               TEXT,
  ADD COLUMN IF NOT EXISTS "unregistered_name"     TEXT,
  ADD COLUMN IF NOT EXISTS "unregistered_phone"    TEXT,
  ADD COLUMN IF NOT EXISTS "unregistered_location" TEXT,
  ADD COLUMN IF NOT EXISTS "resolution_summary"    TEXT,
  ADD COLUMN IF NOT EXISTS "resolved_by_id"        TEXT,
  ADD COLUMN IF NOT EXISTS "reopened_at"           TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reopened_by_id"        TEXT,
  ADD COLUMN IF NOT EXISTS "reopen_count"          INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "related_enquiry_id"    TEXT;

CREATE INDEX IF NOT EXISTS "support_tickets_category_id_idx" ON "support_tickets"("category_id");
CREATE INDEX IF NOT EXISTS "support_tickets_department_id_idx" ON "support_tickets"("department_id");

-- ---------------------------------------------------------------------------
-- customer_care_categories
-- ---------------------------------------------------------------------------
CREATE TABLE "customer_care_categories" (
    "id"          TEXT NOT NULL,
    "name"        TEXT NOT NULL,
    "description" TEXT,
    "is_active"   BOOLEAN NOT NULL DEFAULT true,
    "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"  TIMESTAMP(3) NOT NULL,
    CONSTRAINT "customer_care_categories_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "customer_care_categories_name_key" ON "customer_care_categories"("name");
CREATE INDEX "customer_care_categories_is_active_idx" ON "customer_care_categories"("is_active");

-- FK from support_tickets to category
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_category_id_fkey"
  FOREIGN KEY ("category_id") REFERENCES "customer_care_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- customer_care_messages
-- ---------------------------------------------------------------------------
CREATE TABLE "customer_care_messages" (
    "id"           TEXT NOT NULL,
    "ticket_id"    TEXT NOT NULL,
    "author_id"    TEXT NOT NULL,
    "content"      TEXT NOT NULL,
    "message_type" "ticket_message_type" NOT NULL DEFAULT 'STAFF_INTERNAL_NOTE',
    "created_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_care_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customer_care_messages_ticket_id_idx" ON "customer_care_messages"("ticket_id");
CREATE INDEX "customer_care_messages_message_type_idx" ON "customer_care_messages"("message_type");
CREATE INDEX "customer_care_messages_created_at_idx" ON "customer_care_messages"("created_at");
ALTER TABLE "customer_care_messages" ADD CONSTRAINT "customer_care_messages_ticket_id_fkey"
  FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customer_care_messages" ADD CONSTRAINT "customer_care_messages_author_id_fkey"
  FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- customer_care_status_history
-- ---------------------------------------------------------------------------
CREATE TABLE "customer_care_status_history" (
    "id"          TEXT NOT NULL,
    "ticket_id"   TEXT NOT NULL,
    "actor_id"    TEXT NOT NULL,
    "from_status" TEXT NOT NULL,
    "to_status"   TEXT NOT NULL,
    "reason"      TEXT,
    "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_care_status_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customer_care_status_history_ticket_id_idx" ON "customer_care_status_history"("ticket_id");
CREATE INDEX "customer_care_status_history_created_at_idx" ON "customer_care_status_history"("created_at");
ALTER TABLE "customer_care_status_history" ADD CONSTRAINT "customer_care_status_history_ticket_id_fkey"
  FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- customer_care_assignment_history
-- ---------------------------------------------------------------------------
CREATE TABLE "customer_care_assignment_history" (
    "id"                  TEXT NOT NULL,
    "ticket_id"           TEXT NOT NULL,
    "assigned_by_id"      TEXT NOT NULL,
    "from_officer_id"     TEXT,
    "to_officer_id"       TEXT,
    "from_department_id"  TEXT,
    "to_department_id"    TEXT,
    "reason"              TEXT,
    "created_at"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_care_assignment_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customer_care_assignment_history_ticket_id_idx" ON "customer_care_assignment_history"("ticket_id");
CREATE INDEX "customer_care_assignment_history_created_at_idx" ON "customer_care_assignment_history"("created_at");
ALTER TABLE "customer_care_assignment_history" ADD CONSTRAINT "customer_care_assignment_history_ticket_id_fkey"
  FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- customer_care_escalations
-- ---------------------------------------------------------------------------
CREATE TABLE "customer_care_escalations" (
    "id"                   TEXT NOT NULL,
    "ticket_id"            TEXT NOT NULL,
    "escalated_by_id"      TEXT NOT NULL,
    "escalated_to_id"      TEXT,
    "escalated_to_dept_id" TEXT,
    "reason"               TEXT NOT NULL,
    "status"               "escalation_status" NOT NULL DEFAULT 'OPEN',
    "resolved_at"          TIMESTAMP(3),
    "created_at"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"           TIMESTAMP(3) NOT NULL,
    CONSTRAINT "customer_care_escalations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customer_care_escalations_ticket_id_idx" ON "customer_care_escalations"("ticket_id");
CREATE INDEX "customer_care_escalations_status_idx" ON "customer_care_escalations"("status");
CREATE INDEX "customer_care_escalations_created_at_idx" ON "customer_care_escalations"("created_at");
ALTER TABLE "customer_care_escalations" ADD CONSTRAINT "customer_care_escalations_ticket_id_fkey"
  FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- customer_care_attachments
-- ---------------------------------------------------------------------------
CREATE TABLE "customer_care_attachments" (
    "id"                TEXT NOT NULL,
    "ticket_id"         TEXT NOT NULL,
    "uploaded_by_id"    TEXT NOT NULL,
    "public_id"         TEXT NOT NULL,
    "secure_url"        TEXT NOT NULL,
    "format"            TEXT NOT NULL,
    "bytes"             INTEGER NOT NULL,
    "original_filename" TEXT,
    "is_deleted"        BOOLEAN NOT NULL DEFAULT false,
    "created_at"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_care_attachments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "customer_care_attachments_public_id_key" ON "customer_care_attachments"("public_id");
CREATE INDEX "customer_care_attachments_ticket_id_idx" ON "customer_care_attachments"("ticket_id");
CREATE INDEX "customer_care_attachments_is_deleted_idx" ON "customer_care_attachments"("is_deleted");
ALTER TABLE "customer_care_attachments" ADD CONSTRAINT "customer_care_attachments_ticket_id_fkey"
  FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_care_attachments" ADD CONSTRAINT "customer_care_attachments_uploaded_by_id_fkey"
  FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- customer_care_sla_configs
-- ---------------------------------------------------------------------------
CREATE TABLE "customer_care_sla_configs" (
    "id"                        TEXT NOT NULL,
    "priority"                  TEXT,
    "category_id"               TEXT,
    "response_target_minutes"   INTEGER NOT NULL,
    "resolution_target_minutes" INTEGER NOT NULL,
    "is_active"                 BOOLEAN NOT NULL DEFAULT true,
    "created_at"                TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"                TIMESTAMP(3) NOT NULL,
    CONSTRAINT "customer_care_sla_configs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customer_care_sla_configs_priority_idx" ON "customer_care_sla_configs"("priority");
CREATE INDEX "customer_care_sla_configs_category_id_idx" ON "customer_care_sla_configs"("category_id");

-- ---------------------------------------------------------------------------
-- Seed default categories
-- ---------------------------------------------------------------------------
INSERT INTO "customer_care_categories" ("id","name","description","is_active","created_at","updated_at") VALUES
  (gen_random_uuid(),'Registration Assistance','Help with farmer registration',true,NOW(),NOW()),
  (gen_random_uuid(),'Profile Correction','Corrections to farmer profile data',true,NOW(),NOW()),
  (gen_random_uuid(),'Account and Login','Account access issues',true,NOW(),NOW()),
  (gen_random_uuid(),'Extension Service Complaints','Complaints about extension services',true,NOW(),NOW()),
  (gen_random_uuid(),'Agricultural Information','General farming information requests',true,NOW(),NOW()),
  (gen_random_uuid(),'Programme Enquiries','Questions about PADP programmes',true,NOW(),NOW()),
  (gen_random_uuid(),'Staff Conduct Complaints','Complaints about staff behaviour',true,NOW(),NOW()),
  (gen_random_uuid(),'Technical Problems','Platform technical issues',true,NOW(),NOW()),
  (gen_random_uuid(),'General Feedback','General feedback and suggestions',true,NOW(),NOW()),
  (gen_random_uuid(),'Other','Other requests',true,NOW(),NOW());
