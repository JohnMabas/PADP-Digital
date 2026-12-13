-- Phase 12: USSD Integration
-- Applied: 2026-12-13

CREATE TYPE "ussd_session_status" AS ENUM ('ACTIVE','EXPIRED','TERMINATED','ERROR');
CREATE TYPE "ussd_registration_status" AS ENUM ('PENDING_VERIFICATION','UNDER_REVIEW','APPROVED','REJECTED','LINKED_TO_EXISTING');

CREATE TABLE "ussd_sessions" ("id" TEXT NOT NULL, "provider_session_id" TEXT NOT NULL, "caller_phone" TEXT NOT NULL, "menu_state" TEXT NOT NULL DEFAULT 'MAIN', "selected_language" TEXT NOT NULL DEFAULT 'en', "status" "ussd_session_status" NOT NULL DEFAULT 'ACTIVE', "session_data" JSONB, "request_count" INTEGER NOT NULL DEFAULT 0, "last_input" TEXT, "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "last_activity_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expires_at" TIMESTAMP(3) NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "ussd_sessions_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "ussd_sessions_provider_session_id_key" ON "ussd_sessions"("provider_session_id");
CREATE INDEX "ussd_sessions_caller_phone_idx" ON "ussd_sessions"("caller_phone");
CREATE INDEX "ussd_sessions_status_idx" ON "ussd_sessions"("status");
CREATE INDEX "ussd_sessions_expires_at_idx" ON "ussd_sessions"("expires_at");

CREATE TABLE "ussd_registration_requests" ("id" TEXT NOT NULL, "request_ref" TEXT NOT NULL, "session_id" TEXT, "caller_phone" TEXT NOT NULL, "full_name" TEXT NOT NULL, "zone_id" TEXT, "block_id" TEXT, "cell_id" TEXT, "village_id" TEXT, "main_crop" TEXT, "status" "ussd_registration_status" NOT NULL DEFAULT 'PENDING_VERIFICATION', "review_notes" TEXT, "linked_farmer_id" TEXT, "reviewed_by_id" TEXT, "reviewed_at" TIMESTAMP(3), "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "ussd_registration_requests_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "ussd_registration_requests_request_ref_key" ON "ussd_registration_requests"("request_ref");
CREATE INDEX "ussd_registration_requests_caller_phone_idx" ON "ussd_registration_requests"("caller_phone");
CREATE INDEX "ussd_registration_requests_status_idx" ON "ussd_registration_requests"("status");
CREATE INDEX "ussd_registration_requests_created_at_idx" ON "ussd_registration_requests"("created_at");
ALTER TABLE "ussd_registration_requests" ADD CONSTRAINT "ussd_registration_requests_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "ussd_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ussd_registration_history" ("id" TEXT NOT NULL, "request_id" TEXT NOT NULL, "from_status" TEXT NOT NULL, "to_status" TEXT NOT NULL, "action" TEXT NOT NULL, "actor_id" TEXT, "reason" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ussd_registration_history_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ussd_registration_history_request_id_idx" ON "ussd_registration_history"("request_id");
CREATE INDEX "ussd_registration_history_created_at_idx" ON "ussd_registration_history"("created_at");
ALTER TABLE "ussd_registration_history" ADD CONSTRAINT "ussd_registration_history_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ussd_registration_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ussd_request_logs" ("id" TEXT NOT NULL, "session_id" TEXT, "provider_session_id" TEXT, "request_type" TEXT NOT NULL, "menu_state" TEXT, "processing_status" TEXT NOT NULL, "error_category" TEXT, "duration_ms" INTEGER, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ussd_request_logs_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ussd_request_logs_session_id_idx" ON "ussd_request_logs"("session_id");
CREATE INDEX "ussd_request_logs_request_type_idx" ON "ussd_request_logs"("request_type");
CREATE INDEX "ussd_request_logs_created_at_idx" ON "ussd_request_logs"("created_at");
ALTER TABLE "ussd_request_logs" ADD CONSTRAINT "ussd_request_logs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "ussd_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
