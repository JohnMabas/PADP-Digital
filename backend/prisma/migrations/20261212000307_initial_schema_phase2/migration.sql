-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "staff_role" AS ENUM ('ADMIN', 'PROGRAMME_MANAGER', 'DEPARTMENT_HEAD', 'ZONAL_PROGRAMME_MANAGER', 'ZEO', 'ZPO', 'AEO', 'SMS', 'BES', 'BEA', 'VEA', 'INPUT_OFFICER', 'REGISTRATION_OFFICER', 'MONITORING_OFFICER', 'CUSTOMER_CARE');

-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "land_ownership" AS ENUM ('OWNED', 'LEASED', 'COMMUNAL', 'OTHER');

-- CreateEnum
CREATE TYPE "group_member_role" AS ENUM ('MEMBER', 'LEADER', 'SECRETARY');

-- CreateEnum
CREATE TYPE "visit_type" AS ENUM ('SCHEDULED', 'UNSCHEDULED', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "follow_up_status" AS ENUM ('PENDING', 'COMPLETED', 'OVERDUE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "advisory_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "query_channel" AS ENUM ('IN_APP', 'USSD', 'IN_PERSON', 'PHONE');

-- CreateEnum
CREATE TYPE "query_status" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "programme_status" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "beneficiary_status" AS ENUM ('ACTIVE', 'COMPLETED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "notification_status" AS ENUM ('UNREAD', 'READ', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "notification_channel" AS ENUM ('IN_APP', 'EMAIL', 'SMS');

-- CreateEnum
CREATE TYPE "ticket_status" AS ENUM ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ticket_priority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ticket_channel" AS ENUM ('IN_APP', 'USSD', 'PHONE', 'IN_PERSON');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "phone_number" TEXT,
    "full_name" TEXT NOT NULL,
    "role" "staff_role" NOT NULL,
    "status" "account_status" NOT NULL DEFAULT 'ACTIVE',
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "password_hash" TEXT,
    "google_id" TEXT,
    "profile_photo_url" TEXT,
    "profile_photo_id" TEXT,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "session_token" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "description" TEXT,
    "metadata" JSONB,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "head_user_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zones" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocks" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "zone_id" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cells" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "block_id" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cells_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "villages" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cell_id" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "villages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_assignments" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "department_id" TEXT,
    "zone_id" TEXT,
    "block_id" TEXT,
    "cell_id" TEXT,
    "designation" TEXT,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmers" (
    "id" TEXT NOT NULL,
    "farmer_code" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "other_name" TEXT,
    "gender" TEXT,
    "date_of_birth" TIMESTAMP(3),
    "phone_number" TEXT,
    "alternative_phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "national_id_number" TEXT,
    "profile_photo_url" TEXT,
    "profile_photo_id" TEXT,
    "zone_id" TEXT,
    "block_id" TEXT,
    "cell_id" TEXT,
    "village_id" TEXT,
    "verification_status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "registered_by_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "farmers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farms" (
    "id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "name" TEXT,
    "cell_id" TEXT,
    "village_id" TEXT,
    "land_size_ha" DECIMAL(10,4),
    "land_ownership" "land_ownership" NOT NULL DEFAULT 'OWNED',
    "gps_latitude" DECIMAL(10,7),
    "gps_longitude" DECIMAL(10,7),
    "primary_crop" TEXT,
    "other_crops" JSONB,
    "soil_type" TEXT,
    "irrigated" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_groups" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cell_id" TEXT NOT NULL,
    "contact_farmer_id" TEXT,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmer_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_group_members" (
    "id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "role" "group_member_role" NOT NULL DEFAULT 'MEMBER',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmer_group_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extension_officer_assignments" (
    "id" TEXT NOT NULL,
    "officer_id" TEXT NOT NULL,
    "zone_id" TEXT,
    "block_id" TEXT,
    "cell_id" TEXT,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "extension_officer_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extension_visits" (
    "id" TEXT NOT NULL,
    "officer_id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "farm_id" TEXT,
    "visit_date" TIMESTAMP(3) NOT NULL,
    "visit_type" "visit_type" NOT NULL DEFAULT 'SCHEDULED',
    "purpose_notes" TEXT,
    "observations" TEXT,
    "weather_conditions" TEXT,
    "gps_latitude" DECIMAL(10,7),
    "gps_longitude" DECIMAL(10,7),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "extension_visits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_recommendations" (
    "id" TEXT NOT NULL,
    "visit_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "follow_up_required" BOOLEAN NOT NULL DEFAULT false,
    "follow_up_due_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visit_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "visit_id" TEXT,
    "query_id" TEXT,
    "officer_id" TEXT NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),
    "status" "follow_up_status" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmer_queries" (
    "id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "assigned_to_id" TEXT,
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "channel" "query_channel" NOT NULL DEFAULT 'IN_APP',
    "status" "query_status" NOT NULL DEFAULT 'OPEN',
    "resolved_at" TIMESTAMP(3),
    "resolution_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmer_queries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "advisories" (
    "id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "topic" TEXT,
    "target_crop" TEXT,
    "target_zones" JSONB,
    "status" "advisory_status" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "advisories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programmes" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "programme_type" TEXT,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "status" "programme_status" NOT NULL DEFAULT 'DRAFT',
    "department_id" TEXT,
    "manager_id" TEXT NOT NULL,
    "target_zones" JSONB,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programmes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_beneficiaries" (
    "id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "farmer_id" TEXT NOT NULL,
    "status" "beneficiary_status" NOT NULL DEFAULT 'ACTIVE',
    "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enrolled_by_id" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_beneficiaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "farmer_id" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "notification_type" TEXT NOT NULL,
    "channel" "notification_channel" NOT NULL DEFAULT 'IN_APP',
    "status" "notification_status" NOT NULL DEFAULT 'UNREAD',
    "reference_id" TEXT,
    "reference_type" TEXT,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" TEXT NOT NULL,
    "ticket_reference" TEXT NOT NULL,
    "farmer_id" TEXT,
    "submitted_by_id" TEXT,
    "channel_source" "ticket_channel" NOT NULL DEFAULT 'IN_APP',
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ticket_status" NOT NULL DEFAULT 'OPEN',
    "priority" "ticket_priority" NOT NULL DEFAULT 'MEDIUM',
    "assigned_to_id" TEXT,
    "assigned_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_responses" (
    "id" TEXT NOT NULL,
    "ticket_id" TEXT NOT NULL,
    "responder_id" TEXT NOT NULL,
    "response_text" TEXT NOT NULL,
    "is_internal_note" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_responses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_number_key" ON "users"("phone_number");

-- CreateIndex
CREATE UNIQUE INDEX "users_google_id_key" ON "users"("google_id");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_phone_number_idx" ON "users"("phone_number");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_session_token_idx" ON "sessions"("session_token");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "departments_name_key" ON "departments"("name");

-- CreateIndex
CREATE UNIQUE INDEX "departments_code_key" ON "departments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "departments_head_user_id_key" ON "departments"("head_user_id");

-- CreateIndex
CREATE INDEX "departments_is_active_idx" ON "departments"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "zones_name_key" ON "zones"("name");

-- CreateIndex
CREATE UNIQUE INDEX "zones_code_key" ON "zones"("code");

-- CreateIndex
CREATE INDEX "zones_is_active_idx" ON "zones"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "blocks_code_key" ON "blocks"("code");

-- CreateIndex
CREATE INDEX "blocks_zone_id_idx" ON "blocks"("zone_id");

-- CreateIndex
CREATE INDEX "blocks_is_active_idx" ON "blocks"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "blocks_name_zone_id_key" ON "blocks"("name", "zone_id");

-- CreateIndex
CREATE UNIQUE INDEX "cells_code_key" ON "cells"("code");

-- CreateIndex
CREATE INDEX "cells_block_id_idx" ON "cells"("block_id");

-- CreateIndex
CREATE INDEX "cells_is_active_idx" ON "cells"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "cells_name_block_id_key" ON "cells"("name", "block_id");

-- CreateIndex
CREATE INDEX "villages_cell_id_idx" ON "villages"("cell_id");

-- CreateIndex
CREATE INDEX "villages_is_active_idx" ON "villages"("is_active");

-- CreateIndex
CREATE INDEX "staff_assignments_user_id_idx" ON "staff_assignments"("user_id");

-- CreateIndex
CREATE INDEX "staff_assignments_department_id_idx" ON "staff_assignments"("department_id");

-- CreateIndex
CREATE INDEX "staff_assignments_zone_id_idx" ON "staff_assignments"("zone_id");

-- CreateIndex
CREATE INDEX "staff_assignments_block_id_idx" ON "staff_assignments"("block_id");

-- CreateIndex
CREATE INDEX "staff_assignments_cell_id_idx" ON "staff_assignments"("cell_id");

-- CreateIndex
CREATE INDEX "staff_assignments_is_active_idx" ON "staff_assignments"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "farmers_farmer_code_key" ON "farmers"("farmer_code");

-- CreateIndex
CREATE INDEX "farmers_farmer_code_idx" ON "farmers"("farmer_code");

-- CreateIndex
CREATE INDEX "farmers_phone_number_idx" ON "farmers"("phone_number");

-- CreateIndex
CREATE INDEX "farmers_email_idx" ON "farmers"("email");

-- CreateIndex
CREATE INDEX "farmers_zone_id_idx" ON "farmers"("zone_id");

-- CreateIndex
CREATE INDEX "farmers_block_id_idx" ON "farmers"("block_id");

-- CreateIndex
CREATE INDEX "farmers_cell_id_idx" ON "farmers"("cell_id");

-- CreateIndex
CREATE INDEX "farmers_village_id_idx" ON "farmers"("village_id");

-- CreateIndex
CREATE INDEX "farmers_verification_status_idx" ON "farmers"("verification_status");

-- CreateIndex
CREATE INDEX "farmers_is_active_idx" ON "farmers"("is_active");

-- CreateIndex
CREATE INDEX "farmers_deleted_at_idx" ON "farmers"("deleted_at");

-- CreateIndex
CREATE INDEX "farms_farmer_id_idx" ON "farms"("farmer_id");

-- CreateIndex
CREATE INDEX "farms_cell_id_idx" ON "farms"("cell_id");

-- CreateIndex
CREATE INDEX "farms_village_id_idx" ON "farms"("village_id");

-- CreateIndex
CREATE INDEX "farms_is_active_idx" ON "farms"("is_active");

-- CreateIndex
CREATE INDEX "farmer_groups_cell_id_idx" ON "farmer_groups"("cell_id");

-- CreateIndex
CREATE INDEX "farmer_groups_is_active_idx" ON "farmer_groups"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "farmer_groups_name_cell_id_key" ON "farmer_groups"("name", "cell_id");

-- CreateIndex
CREATE INDEX "farmer_group_members_group_id_idx" ON "farmer_group_members"("group_id");

-- CreateIndex
CREATE INDEX "farmer_group_members_farmer_id_idx" ON "farmer_group_members"("farmer_id");

-- CreateIndex
CREATE INDEX "extension_officer_assignments_officer_id_idx" ON "extension_officer_assignments"("officer_id");

-- CreateIndex
CREATE INDEX "extension_officer_assignments_zone_id_idx" ON "extension_officer_assignments"("zone_id");

-- CreateIndex
CREATE INDEX "extension_officer_assignments_block_id_idx" ON "extension_officer_assignments"("block_id");

-- CreateIndex
CREATE INDEX "extension_officer_assignments_cell_id_idx" ON "extension_officer_assignments"("cell_id");

-- CreateIndex
CREATE INDEX "extension_officer_assignments_is_active_idx" ON "extension_officer_assignments"("is_active");

-- CreateIndex
CREATE INDEX "extension_visits_officer_id_idx" ON "extension_visits"("officer_id");

-- CreateIndex
CREATE INDEX "extension_visits_farmer_id_idx" ON "extension_visits"("farmer_id");

-- CreateIndex
CREATE INDEX "extension_visits_farm_id_idx" ON "extension_visits"("farm_id");

-- CreateIndex
CREATE INDEX "extension_visits_visit_date_idx" ON "extension_visits"("visit_date");

-- CreateIndex
CREATE INDEX "visit_recommendations_visit_id_idx" ON "visit_recommendations"("visit_id");

-- CreateIndex
CREATE INDEX "visit_recommendations_author_id_idx" ON "visit_recommendations"("author_id");

-- CreateIndex
CREATE INDEX "follow_ups_farmer_id_idx" ON "follow_ups"("farmer_id");

-- CreateIndex
CREATE INDEX "follow_ups_officer_id_idx" ON "follow_ups"("officer_id");

-- CreateIndex
CREATE INDEX "follow_ups_visit_id_idx" ON "follow_ups"("visit_id");

-- CreateIndex
CREATE INDEX "follow_ups_query_id_idx" ON "follow_ups"("query_id");

-- CreateIndex
CREATE INDEX "follow_ups_status_idx" ON "follow_ups"("status");

-- CreateIndex
CREATE INDEX "follow_ups_due_date_idx" ON "follow_ups"("due_date");

-- CreateIndex
CREATE INDEX "farmer_queries_farmer_id_idx" ON "farmer_queries"("farmer_id");

-- CreateIndex
CREATE INDEX "farmer_queries_assigned_to_id_idx" ON "farmer_queries"("assigned_to_id");

-- CreateIndex
CREATE INDEX "farmer_queries_status_idx" ON "farmer_queries"("status");

-- CreateIndex
CREATE UNIQUE INDEX "advisories_slug_key" ON "advisories"("slug");

-- CreateIndex
CREATE INDEX "advisories_author_id_idx" ON "advisories"("author_id");

-- CreateIndex
CREATE INDEX "advisories_status_idx" ON "advisories"("status");

-- CreateIndex
CREATE INDEX "advisories_published_at_idx" ON "advisories"("published_at");

-- CreateIndex
CREATE INDEX "advisories_language_idx" ON "advisories"("language");

-- CreateIndex
CREATE UNIQUE INDEX "programmes_code_key" ON "programmes"("code");

-- CreateIndex
CREATE INDEX "programmes_status_idx" ON "programmes"("status");

-- CreateIndex
CREATE INDEX "programmes_department_id_idx" ON "programmes"("department_id");

-- CreateIndex
CREATE INDEX "programmes_manager_id_idx" ON "programmes"("manager_id");

-- CreateIndex
CREATE INDEX "programmes_start_date_idx" ON "programmes"("start_date");

-- CreateIndex
CREATE INDEX "programme_beneficiaries_programme_id_idx" ON "programme_beneficiaries"("programme_id");

-- CreateIndex
CREATE INDEX "programme_beneficiaries_farmer_id_idx" ON "programme_beneficiaries"("farmer_id");

-- CreateIndex
CREATE INDEX "programme_beneficiaries_status_idx" ON "programme_beneficiaries"("status");

-- CreateIndex
CREATE UNIQUE INDEX "programme_beneficiaries_programme_id_farmer_id_key" ON "programme_beneficiaries"("programme_id", "farmer_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_idx" ON "notifications"("user_id");

-- CreateIndex
CREATE INDEX "notifications_farmer_id_idx" ON "notifications"("farmer_id");

-- CreateIndex
CREATE INDEX "notifications_status_idx" ON "notifications"("status");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_ticket_reference_key" ON "support_tickets"("ticket_reference");

-- CreateIndex
CREATE INDEX "support_tickets_farmer_id_idx" ON "support_tickets"("farmer_id");

-- CreateIndex
CREATE INDEX "support_tickets_submitted_by_id_idx" ON "support_tickets"("submitted_by_id");

-- CreateIndex
CREATE INDEX "support_tickets_assigned_to_id_idx" ON "support_tickets"("assigned_to_id");

-- CreateIndex
CREATE INDEX "support_tickets_status_idx" ON "support_tickets"("status");

-- CreateIndex
CREATE INDEX "support_tickets_priority_idx" ON "support_tickets"("priority");

-- CreateIndex
CREATE INDEX "support_tickets_created_at_idx" ON "support_tickets"("created_at");

-- CreateIndex
CREATE INDEX "ticket_responses_ticket_id_idx" ON "ticket_responses"("ticket_id");

-- CreateIndex
CREATE INDEX "ticket_responses_responder_id_idx" ON "ticket_responses"("responder_id");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_head_user_id_fkey" FOREIGN KEY ("head_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cells" ADD CONSTRAINT "cells_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "blocks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "villages" ADD CONSTRAINT "villages_cell_id_fkey" FOREIGN KEY ("cell_id") REFERENCES "cells"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "blocks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_cell_id_fkey" FOREIGN KEY ("cell_id") REFERENCES "cells"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmers" ADD CONSTRAINT "farmers_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmers" ADD CONSTRAINT "farmers_registered_by_id_fkey" FOREIGN KEY ("registered_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmers" ADD CONSTRAINT "farmers_cell_id_fkey" FOREIGN KEY ("cell_id") REFERENCES "cells"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmers" ADD CONSTRAINT "farmers_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "villages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farms" ADD CONSTRAINT "farms_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farms" ADD CONSTRAINT "farms_cell_id_fkey" FOREIGN KEY ("cell_id") REFERENCES "cells"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farms" ADD CONSTRAINT "farms_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "villages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_groups" ADD CONSTRAINT "farmer_groups_cell_id_fkey" FOREIGN KEY ("cell_id") REFERENCES "cells"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_groups" ADD CONSTRAINT "farmer_groups_contact_farmer_id_fkey" FOREIGN KEY ("contact_farmer_id") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_group_members" ADD CONSTRAINT "farmer_group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "farmer_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_group_members" ADD CONSTRAINT "farmer_group_members_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extension_officer_assignments" ADD CONSTRAINT "extension_officer_assignments_officer_id_fkey" FOREIGN KEY ("officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extension_officer_assignments" ADD CONSTRAINT "extension_officer_assignments_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extension_officer_assignments" ADD CONSTRAINT "extension_officer_assignments_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "blocks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extension_officer_assignments" ADD CONSTRAINT "extension_officer_assignments_cell_id_fkey" FOREIGN KEY ("cell_id") REFERENCES "cells"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extension_visits" ADD CONSTRAINT "extension_visits_officer_id_fkey" FOREIGN KEY ("officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extension_visits" ADD CONSTRAINT "extension_visits_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extension_visits" ADD CONSTRAINT "extension_visits_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visit_recommendations" ADD CONSTRAINT "visit_recommendations_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "extension_visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visit_recommendations" ADD CONSTRAINT "visit_recommendations_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "extension_visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_query_id_fkey" FOREIGN KEY ("query_id") REFERENCES "farmer_queries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_officer_id_fkey" FOREIGN KEY ("officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_queries" ADD CONSTRAINT "farmer_queries_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmer_queries" ADD CONSTRAINT "farmer_queries_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advisories" ADD CONSTRAINT "advisories_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_beneficiaries" ADD CONSTRAINT "programme_beneficiaries_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_beneficiaries" ADD CONSTRAINT "programme_beneficiaries_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_beneficiaries" ADD CONSTRAINT "programme_beneficiaries_enrolled_by_id_fkey" FOREIGN KEY ("enrolled_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_farmer_id_fkey" FOREIGN KEY ("farmer_id") REFERENCES "farmers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_responses" ADD CONSTRAINT "ticket_responses_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_responses" ADD CONSTRAINT "ticket_responses_responder_id_fkey" FOREIGN KEY ("responder_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
