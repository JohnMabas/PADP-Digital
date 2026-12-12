-- Phase 8: Notifications and Brevo Email Integration
-- Applied: 2026-12-12
-- Safe: extends existing notifications table, adds new tables only

-- ---------------------------------------------------------------------------
-- New enumerations
-- ---------------------------------------------------------------------------

CREATE TYPE "notification_priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');
CREATE TYPE "notification_category" AS ENUM ('ACCOUNT', 'FARMER', 'EXTENSION', 'ENQUIRY', 'ADVISORY', 'PROGRAMME', 'APPLICATION', 'BENEFICIARY', 'SYSTEM', 'SECURITY');
CREATE TYPE "email_delivery_status" AS ENUM ('PENDING', 'PROCESSING', 'ACCEPTED', 'DELIVERED', 'FAILED', 'RETRY_SCHEDULED', 'CANCELLED');

-- ---------------------------------------------------------------------------
-- Extend existing notifications table
-- ---------------------------------------------------------------------------

ALTER TABLE "notifications"
  ADD COLUMN "priority" "notification_priority" NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN "category" "notification_category" NOT NULL DEFAULT 'SYSTEM',
  ADD COLUMN "action_url" TEXT,
  ADD COLUMN "expires_at" TIMESTAMP(3);

CREATE INDEX "notifications_category_idx" ON "notifications"("category");
CREATE INDEX "notifications_expires_at_idx" ON "notifications"("expires_at");

-- ---------------------------------------------------------------------------
-- notification_preferences
-- ---------------------------------------------------------------------------

CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_categories" JSONB NOT NULL DEFAULT '{}',
    "in_app_categories" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "notification_preferences"("user_id");

ALTER TABLE "notification_preferences"
  ADD CONSTRAINT "notification_preferences_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- email_deliveries
-- ---------------------------------------------------------------------------

CREATE TABLE "email_deliveries" (
    "id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "user_id" TEXT,
    "recipient_email" TEXT NOT NULL,
    "recipient_name" TEXT,
    "subject" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "template_data" JSONB NOT NULL,
    "category" "notification_category" NOT NULL DEFAULT 'SYSTEM',
    "reference_id" TEXT,
    "reference_type" TEXT,
    "status" "email_delivery_status" NOT NULL DEFAULT 'PENDING',
    "provider_message_id" TEXT,
    "provider_name" TEXT NOT NULL DEFAULT 'brevo',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "last_attempt_at" TIMESTAMP(3),
    "next_retry_at" TIMESTAMP(3),
    "failure_reason" TEXT,
    "is_permanent_failure" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "email_deliveries_idempotency_key_key" ON "email_deliveries"("idempotency_key");
CREATE INDEX "email_deliveries_status_idx" ON "email_deliveries"("status");
CREATE INDEX "email_deliveries_user_id_idx" ON "email_deliveries"("user_id");
CREATE INDEX "email_deliveries_recipient_email_idx" ON "email_deliveries"("recipient_email");
CREATE INDEX "email_deliveries_template_id_idx" ON "email_deliveries"("template_id");
CREATE INDEX "email_deliveries_next_retry_at_idx" ON "email_deliveries"("next_retry_at");
CREATE INDEX "email_deliveries_created_at_idx" ON "email_deliveries"("created_at");
CREATE INDEX "email_deliveries_provider_message_id_idx" ON "email_deliveries"("provider_message_id");

ALTER TABLE "email_deliveries"
  ADD CONSTRAINT "email_deliveries_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- email_delivery_attempts
-- ---------------------------------------------------------------------------

CREATE TABLE "email_delivery_attempts" (
    "id" TEXT NOT NULL,
    "delivery_id" TEXT NOT NULL,
    "attempt_number" INTEGER NOT NULL,
    "http_status" INTEGER,
    "message_id" TEXT,
    "succeeded" BOOLEAN NOT NULL,
    "error_message" TEXT,
    "is_permanent" BOOLEAN NOT NULL DEFAULT false,
    "attempted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_delivery_attempts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "email_delivery_attempts_delivery_id_idx" ON "email_delivery_attempts"("delivery_id");
CREATE INDEX "email_delivery_attempts_attempted_at_idx" ON "email_delivery_attempts"("attempted_at");

ALTER TABLE "email_delivery_attempts"
  ADD CONSTRAINT "email_delivery_attempts_delivery_id_fkey"
  FOREIGN KEY ("delivery_id") REFERENCES "email_deliveries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- email_provider_events
-- ---------------------------------------------------------------------------

CREATE TABLE "email_provider_events" (
    "id" TEXT NOT NULL,
    "provider_message_id" TEXT,
    "delivery_id" TEXT,
    "event_type" TEXT NOT NULL,
    "event_timestamp" TIMESTAMP(3),
    "raw_payload" JSONB NOT NULL,
    "deduplication_key" TEXT NOT NULL,
    "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_provider_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "email_provider_events_deduplication_key_key" ON "email_provider_events"("deduplication_key");
CREATE INDEX "email_provider_events_provider_message_id_idx" ON "email_provider_events"("provider_message_id");
CREATE INDEX "email_provider_events_delivery_id_idx" ON "email_provider_events"("delivery_id");
CREATE INDEX "email_provider_events_event_type_idx" ON "email_provider_events"("event_type");
CREATE INDEX "email_provider_events_processed_at_idx" ON "email_provider_events"("processed_at");

ALTER TABLE "email_provider_events"
  ADD CONSTRAINT "email_provider_events_delivery_id_fkey"
  FOREIGN KEY ("delivery_id") REFERENCES "email_deliveries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
