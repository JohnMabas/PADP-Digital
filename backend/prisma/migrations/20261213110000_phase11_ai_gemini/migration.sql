-- Phase 11: Google Gemini AI and Multilingual Services
-- Applied: 2026-12-13
-- Safe: adds new enums and tables only

CREATE TYPE "ai_feature_type" AS ENUM ('AGRICULTURAL_ASSISTANT','PLATFORM_ASSISTANT','TRANSLATION','SEARCH','ADVISORY_SUMMARISATION','OTHER');
CREATE TYPE "ai_conversation_status" AS ENUM ('ACTIVE','ARCHIVED','DELETED');
CREATE TYPE "ai_message_role" AS ENUM ('USER','ASSISTANT','SYSTEM');
CREATE TYPE "ai_request_status" AS ENUM ('SUCCESS','FAILED','RATE_LIMITED','QUOTA_EXCEEDED','TIMEOUT','INVALID_RESPONSE');
CREATE TYPE "knowledge_source_status" AS ENUM ('DRAFT','PENDING_REVIEW','APPROVED','ARCHIVED','REJECTED');
CREATE TYPE "knowledge_source_category" AS ENUM ('AGRICULTURAL_GUIDANCE','PLATFORM_DOCUMENTATION','PROGRAMME_INFORMATION','ADVISORY_CONTENT','FAQ','OFFICIAL_NOTICE','OTHER');
CREATE TYPE "ai_advisory_draft_status" AS ENUM ('DRAFT','PENDING_REVIEW','APPROVED','REJECTED');

CREATE TABLE "ai_conversations" ("id" TEXT NOT NULL, "user_id" TEXT, "feature_type" "ai_feature_type" NOT NULL, "language" TEXT NOT NULL DEFAULT 'en', "status" "ai_conversation_status" NOT NULL DEFAULT 'ACTIVE', "title" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ai_conversations_user_id_idx" ON "ai_conversations"("user_id");
CREATE INDEX "ai_conversations_feature_type_idx" ON "ai_conversations"("feature_type");
CREATE INDEX "ai_conversations_status_idx" ON "ai_conversations"("status");
CREATE INDEX "ai_conversations_created_at_idx" ON "ai_conversations"("created_at");
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ai_messages" ("id" TEXT NOT NULL, "conversation_id" TEXT NOT NULL, "role" "ai_message_role" NOT NULL, "content" TEXT NOT NULL, "language" TEXT NOT NULL DEFAULT 'en', "source_ref" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ai_messages_conversation_id_idx" ON "ai_messages"("conversation_id");
CREATE INDEX "ai_messages_created_at_idx" ON "ai_messages"("created_at");
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ai_usage_logs" ("id" TEXT NOT NULL, "user_id" TEXT, "feature_type" "ai_feature_type" NOT NULL, "model_name" TEXT NOT NULL, "input_tokens" INTEGER, "output_tokens" INTEGER, "status" "ai_request_status" NOT NULL, "error_category" TEXT, "duration_ms" INTEGER, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ai_usage_logs_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ai_usage_logs_user_id_idx" ON "ai_usage_logs"("user_id");
CREATE INDEX "ai_usage_logs_feature_type_idx" ON "ai_usage_logs"("feature_type");
CREATE INDEX "ai_usage_logs_status_idx" ON "ai_usage_logs"("status");
CREATE INDEX "ai_usage_logs_created_at_idx" ON "ai_usage_logs"("created_at");
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ai_knowledge_sources" ("id" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT, "category" "knowledge_source_category" NOT NULL, "content" TEXT NOT NULL, "version" TEXT NOT NULL DEFAULT '1.0', "status" "knowledge_source_status" NOT NULL DEFAULT 'DRAFT', "language" TEXT NOT NULL DEFAULT 'en', "published_at" TIMESTAMP(3), "expires_at" TIMESTAMP(3), "created_by_id" TEXT NOT NULL, "approved_by_id" TEXT, "approved_at" TIMESTAMP(3), "rejection_reason" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "ai_knowledge_sources_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ai_knowledge_sources_status_idx" ON "ai_knowledge_sources"("status");
CREATE INDEX "ai_knowledge_sources_category_idx" ON "ai_knowledge_sources"("category");
CREATE INDEX "ai_knowledge_sources_language_idx" ON "ai_knowledge_sources"("language");
CREATE INDEX "ai_knowledge_sources_created_by_id_idx" ON "ai_knowledge_sources"("created_by_id");
ALTER TABLE "ai_knowledge_sources" ADD CONSTRAINT "ai_knowledge_sources_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ai_knowledge_sources" ADD CONSTRAINT "ai_knowledge_sources_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ai_advisory_drafts" ("id" TEXT NOT NULL, "advisory_id" TEXT NOT NULL, "generated_content" TEXT NOT NULL, "draft_type" TEXT NOT NULL, "language" TEXT NOT NULL DEFAULT 'en', "status" "ai_advisory_draft_status" NOT NULL DEFAULT 'DRAFT', "reviewed_by_id" TEXT, "reviewed_at" TIMESTAMP(3), "rejection_reason" TEXT, "model_name" TEXT NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "ai_advisory_drafts_pkey" PRIMARY KEY ("id"));
CREATE INDEX "ai_advisory_drafts_advisory_id_idx" ON "ai_advisory_drafts"("advisory_id");
CREATE INDEX "ai_advisory_drafts_status_idx" ON "ai_advisory_drafts"("status");
CREATE INDEX "ai_advisory_drafts_language_idx" ON "ai_advisory_drafts"("language");
CREATE INDEX "ai_advisory_drafts_created_at_idx" ON "ai_advisory_drafts"("created_at");
ALTER TABLE "ai_advisory_drafts" ADD CONSTRAINT "ai_advisory_drafts_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
