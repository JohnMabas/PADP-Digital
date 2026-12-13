# PADP Digital — Migration History

This file records every database migration applied to the PADP Digital backend.
Update this file whenever a new migration is created or applied.

---

## Format

Each entry records:
- **Migration name** — the Prisma-generated filename
- **Date applied** — when it was applied to the main development/production database
- **What it changes** — a plain-language summary
- **Rollback notes** — how to reverse the change if needed
- **Related seed changes** — any updates to `prisma/seed.ts`

---

## Migration log

---

### `20261212000307_initial_schema_phase2`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-12 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate dev --name initial_schema_phase2` |

**What it creates:**

This is the initial schema migration for PADP Digital Phase 2. It creates all core tables from scratch. The Phase 1 scaffold `_system_health` table is removed.

Tables created (24 total):

| Table | Purpose |
|---|---|
| `users` | Platform user accounts (staff, officers) |
| `sessions` | Server-side session records |
| `audit_logs` | Immutable institutional action log |
| `departments` | PADP headquarters departments |
| `zones` | Top-level operational zones |
| `blocks` | Groups of cells within a zone |
| `cells` | Local extension service units within a block |
| `villages` | Communities within a cell |
| `staff_assignments` | Links users to their geographical scope |
| `farmers` | Individual farmer profiles |
| `farms` | Farm records linked to a farmer |
| `farmer_groups` | Organised farmer groups (WIA, etc.) |
| `farmer_group_members` | Farmer-to-group membership records |
| `extension_officer_assignments` | Officer geographical assignments |
| `extension_visits` | Recorded field visits |
| `visit_recommendations` | Recommendations arising from a visit |
| `follow_ups` | Follow-up tasks from visits or queries |
| `farmer_queries` | Questions submitted by farmers |
| `advisories` | Published agricultural advisory content |
| `programmes` | Institutional programmes |
| `programme_beneficiaries` | Farmer enrolment in programmes |
| `notifications` | In-app notifications |
| `support_tickets` | Farmer support requests |
| `ticket_responses` | Officer responses on support tickets |

Enumerations created (24):
`account_status`, `staff_role`, `verification_status`, `land_ownership`,
`group_member_role`, `visit_type`, `follow_up_status`, `advisory_status`,
`query_channel`, `query_status`, `programme_status`, `beneficiary_status`,
`notification_status`, `notification_channel`, `ticket_status`,
`ticket_priority`, `ticket_channel`

**Rollback notes:**

This migration creates all tables. Rolling back would require dropping all 24 tables and their associated enums. This is destructive and should only be done in a development environment with no important data.

```bash
# DEVELOPMENT ONLY — destroys all data
npx prisma migrate reset
```

**Never run `prisma migrate reset` in production.**

**Related seed changes:**

`prisma/seed.ts` created in this phase. Creates 7 demonstration records:
1 admin user, 1 department, 1 zone, 1 block, 1 cell, 1 village, 1 programme.

---

### `20261212005759_add_auth_tokens`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-12 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate dev --name add_auth_tokens` |

**What it creates:**

| Table | Purpose |
|---|---|
| `email_verification_tokens` | Hashed, single-use email verification tokens with expiry |
| `password_reset_tokens` | Hashed, single-use password reset tokens (1 hour TTL) |

**Token storage pattern:** Only a SHA-256 hash of the plaintext token is stored. The plaintext token is sent by email and never persisted. Tokens are single-use (`usedAt` set on first successful use).

**Rollback notes:** Drop `email_verification_tokens` and `password_reset_tokens` tables. This is safe if no verification or reset flows have been initiated.

**Related seed changes:** None — the seed script is unchanged.

---

## Upcoming migrations (future phases)

| Phase | Expected migration | Notes |
|---|---|---|
| B3 | (none — models already exist) | Extension service APIs use existing schema |
| B5 | (none — models already exist) | Notification delivery uses existing schema |
| Future | Add `email_delivery_logs` table | Required for Brevo integration in Phase B5 |
| Future | Add full-text search indexes | GIN indexes on advisory content, farmer names |
| Future | Add `refresh_token` to sessions | If token-based auth is added |

---

*Update this file every time a migration is created or applied.*


---

### `20261212085048_phase5_farmer_registry`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-12 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate dev --name phase5_farmer_registry` |

**What it creates / alters:**

**New enumerations (5):**

| Enum | Values | Purpose |
|---|---|---|
| `registration_status` | `DRAFT`, `PENDING_REVIEW`, `ACTIVE`, `INACTIVE`, `FLAGGED` | Tracks farmer registration workflow state |
| `land_size_unit` | `HECTARES`, `ACRES`, `PLOTS`, `OTHER` | Unit for land size measurements |
| `crop_category` | `CEREAL`, `LEGUME`, `TUBER`, `VEGETABLE`, `FRUIT`, `CASH_CROP`, `TREE_CROP`, `SPICE`, `OTHER` | Broad crop classification |
| `duplicate_match_type` | `EXACT`, `POSSIBLE`, `WEAK` | Confidence tier from duplicate detection |
| `duplicate_review_status` | `PENDING`, `CONFIRMED_DUPLICATE`, `CONFIRMED_UNIQUE` | Outcome of an officer's duplicate review |

**Altered tables (3):**

| Table | Column added | Type | Purpose |
|---|---|---|---|
| `farmers` | `registration_status` | `registration_status` enum, NOT NULL, default `PENDING_REVIEW` | Farmer registration workflow state |
| `farmers` | `registration_date` | `TIMESTAMP`, nullable | Formal registration date |
| `farms` | `land_size_unit` | `land_size_unit` enum, NOT NULL, default `HECTARES` | Unit for `land_size_ha` |
| `farms` | `farming_activities` | `TEXT`, nullable | Main farming activities on the farm |
| `farmer_group_members` | `created_by_id` | `TEXT`, nullable | Officer who created the membership |

**New tables (4):**

| Table | Purpose |
|---|---|
| `crops` | Institution-wide crop catalogue with name, code, category |
| `farm_crops` | Many-to-many join: farm ↔ crop, with area and season details |
| `farmer_history` | Immutable field-level change history for farmer profiles |
| `duplicate_reviews` | Records of duplicate farmer checks awaiting officer review |

**New indexes:**
- `farmers.registration_status`
- `crops.category`, `crops.is_active`
- `farm_crops.farm_id`, `farm_crops.crop_id`, unique(`farm_id`, `crop_id`)
- `farmer_history.farmer_id`, `farmer_history.changed_by_id`, `farmer_history.created_at`
- `duplicate_reviews.farmer_id`, `duplicate_reviews.matched_farmer_id`, `duplicate_reviews.status`, `duplicate_reviews.match_type`

**Rollback notes:**

This migration adds columns with defaults (non-breaking) and creates new tables. Rolling back requires:
1. Dropping tables: `duplicate_reviews`, `farmer_history`, `farm_crops`, `crops`
2. Dropping columns: `farmers.registration_status`, `farmers.registration_date`, `farms.land_size_unit`, `farms.farming_activities`, `farmer_group_members.created_by_id`
3. Dropping enums: `registration_status`, `land_size_unit`, `crop_category`, `duplicate_match_type`, `duplicate_review_status`

```bash
# DEVELOPMENT ONLY — creates a new migration to reverse
npx prisma migrate dev --name revert_phase5
```

**Never run `prisma migrate reset` in production.**

**Related seed changes:** None — the Phase 5 tables (crops, farm_crops, farmer_history, duplicate_reviews) are populated by the application, not seed data. Crop catalogue entries should be added by an authorised officer through the API.


---

### `20261212111938_phase6_extension_services`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-12 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Applied via** | `npx prisma migrate deploy` (migration SQL written manually, then applied) |

**What it creates / alters:**

**New enumerations (11):** `visit_status`, `observation_category`, `observation_severity`, `recommendation_status`, `recommendation_category`, `enquiry_priority`, `enquiry_status`, `enquiry_category`, `advisory_lifecycle_status`, `advisory_category`, `ext_follow_up_status`

**Altered tables:**

| Table | Columns added |
|---|---|
| `extension_visits` | `visit_reference` (TEXT NOT NULL UNIQUE), `visit_status` (enum, default PLANNED), `created_by_id` (TEXT NOT NULL, backfilled from officer_id), `activities_discussed`, `farmer_challenges`, `crops_observed`, `farm_condition`, `problems_identified`, `remarks`, `original_visit_date` |
| `advisories` | `advisory_ref` (TEXT UNIQUE), `category` (advisory_category), `lifecycle_status` (advisory_lifecycle_status, default DRAFT), `target_audience`, `media_url`, `expires_at`, `reviewed_by_id`, `reviewed_at`, `rejection_reason` |

**Safe migration strategy for NOT NULL columns on existing rows:**
- `visit_reference`: backfilled with `PADP-VIS-` + 8-char UUID substring before constraint applied
- `created_by_id`: backfilled from `officer_id` before constraint applied

**New tables (5):** `field_observations`, `extension_recommendations`, `farmer_enquiries`, `enquiry_assignment_history`, `extension_follow_ups`

**Rollback notes:** Drop the 5 new tables. Remove columns from `extension_visits` and `advisories`. Drop the 11 new enums. This is destructive. Only safe in a development environment with no Phase 6 data.

**Related seed changes:** None. Phase 6 data is created by officers through the API.


---

### `20261212122743_phase7_programme_management`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-12 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate dev --name phase7_programme_management` |

**What it creates / alters:**

**New enumerations (10):** `programme_lifecycle_status`, `programme_category`, `beneficiary_lifecycle_status`, `registration_source`, `eligibility_result`, `application_status`, `activity_type`, `activity_status`, `attendance_status`, `outcome_category`

**Altered tables:**

| Table | Columns added |
|---|---|
| `programmes` | `programme_ref` (TEXT UNIQUE), `objectives`, `category` (programme_category), `lifecycle_status` (programme_lifecycle_status, default DRAFT), `target_beneficiary_count`, `implementation_notes`, `monitoring_requirements`, `expected_outcomes`, `applications_open` (BOOLEAN, default false), `application_open_date`, `application_close_date`, `submitted_by_id`, `submitted_at`, `reviewed_by_id`, `reviewed_at`, `rejection_reason` |
| `programme_beneficiaries` | `beneficiary_ref` (TEXT UNIQUE), `application_id` (TEXT UNIQUE), `lifecycle_status` (beneficiary_lifecycle_status, default PENDING), `eligibility_status` (eligibility_result), `registration_source` (registration_source, default OFFICER_ASSISTED), `verification_status` (verification_status, default PENDING), `verified_by_id`, `verified_at`, `rejection_reason` |

**New tables (8):**

| Table | Purpose |
|---|---|
| `programme_geographical_targets` | Structured geographical targeting per programme (replaces JSON targetZones field) |
| `programme_eligibility_criteria` | Configurable eligibility rules per programme (one record per programme) |
| `programme_approval_history` | Immutable log of programme approval/rejection/activation events |
| `programme_applications` | Beneficiary application records with workflow status |
| `beneficiary_verification_history` | Immutable log of beneficiary verification decisions |
| `programme_activities` | Programme activities (training sessions, demos, meetings) |
| `programme_attendance` | Beneficiary attendance at programme activities |
| `programme_outcomes` | Recorded programme outcomes per beneficiary |

**Unique constraints added:**
- `programme_geographical_targets`: no explicit unique constraint (duplicates prevented by application logic)
- `programme_eligibility_criteria`: `programme_id` UNIQUE (one criteria set per programme)
- `programme_applications`: `application_ref` UNIQUE
- `programme_beneficiaries`: `(programme_id, farmer_id)` UNIQUE (prevents duplicate enrolment)
- `programme_attendance`: `(activity_id, beneficiary_id)` UNIQUE (prevents duplicate attendance)

**Rollback notes:** Drop the 8 new tables. Remove columns from `programmes` and `programme_beneficiaries`. Drop the 10 new enums. This is destructive and will lose all Phase 7 data.

**Related seed changes:** `prisma/seed.ts` updated to set `lifecycleStatus: 'DRAFT'` on the demo programme record.

---

### `20261212180000_phase8_notifications_email`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-12 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate dev --name phase8_notifications_email` (apply with `npx prisma migrate deploy` in production) |

**What it creates / alters:**

**New enumerations (3):** `notification_priority`, `notification_category`, `email_delivery_status`

**Altered tables:**

| Table | Columns added |
|---|---|
| `notifications` | `priority` (notification_priority, default NORMAL), `category` (notification_category, default SYSTEM), `action_url` TEXT, `expires_at` TIMESTAMP |

**New tables (4):**

| Table | Purpose |
|---|---|
| `notification_preferences` | Per-user notification channel and category preferences |
| `email_deliveries` | Transactional outbox — one row per outbound email |
| `email_delivery_attempts` | Immutable log of each delivery attempt |
| `email_provider_events` | Brevo webhook event log — idempotent |

**Unique constraints:**
- `notification_preferences`: `user_id` UNIQUE (one record per user)
- `email_deliveries`: `idempotency_key` UNIQUE (prevents duplicate emails)
- `email_provider_events`: `deduplication_key` UNIQUE (idempotent webhook events)

**Safe migration:** Only adds new columns (with defaults) to `notifications` and creates entirely new tables. No existing data is modified.

**Rollback notes:** Drop `email_provider_events`, `email_delivery_attempts`, `email_deliveries`, `notification_preferences`. Remove 4 columns from `notifications`. Drop 3 new enums. Destructive — only safe in development with no Phase 8 data.

**Related seed changes:** None. Phase 8 records are created through the API.

---

### `20261213090000_phase9_analytics_reporting`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-13 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate deploy` (migration SQL written manually) |

**New enum:** `report_export_status` (PENDING, PROCESSING, COMPLETED, FAILED, EXPIRED)

**New indexes on `farmers` table:** `farmers_created_at_idx`, `farmers_registration_date_idx` — required for efficient date-range analytics queries.

**New table:** `report_exports` — tracks report export requests with filters, format, status, row count, and expiry.

**Safe migration:** Adds indexes and new table only. No existing data modified.

**Rollback notes:** Drop `report_exports` table, drop `report_export_status` enum, drop two indexes. Safe in development.

---

### `20261213100000_phase10_media_cloudinary`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-13 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate deploy` |

**New enum:** `media_purpose` (8 values)

**New table:** `media_records` — stores Cloudinary asset metadata linked to platform resources. Never stores binary data or API secrets.

**Unique constraint:** `media_records.public_id` — prevents duplicate Cloudinary asset records.

**Safe migration:** Adds new enum and table only. No existing data modified.

**Rollback:** Drop `media_records` table and `media_purpose` enum. Destructive — only safe in development.

---

### `20261213110000_phase11_ai_gemini`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-13 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate deploy` |

**New enums (7):** `ai_feature_type`, `ai_conversation_status`, `ai_message_role`, `ai_request_status`, `knowledge_source_status`, `knowledge_source_category`, `ai_advisory_draft_status`

**New tables (5):** `ai_conversations`, `ai_messages`, `ai_usage_logs`, `ai_knowledge_sources`, `ai_advisory_drafts`

**Safe migration:** Adds enums and tables only. No existing data modified. Rollback: drop 5 tables and 7 enums.

---

### `20261213120000_phase12_ussd`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-13 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate deploy` |

**New enums (2):** `ussd_session_status`, `ussd_registration_status`

**New tables (4):** `ussd_sessions`, `ussd_registration_requests`, `ussd_registration_history`, `ussd_request_logs`

**Key constraints:** `ussd_sessions.provider_session_id` UNIQUE, `ussd_registration_requests.request_ref` UNIQUE

**Safe migration:** Adds enums and tables only. No existing data modified.

---

### `20261213130000_phase13_customer_care`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-13 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate deploy` |

**Extended enums:** `ticket_status` (+3 values), `ticket_channel` (+4 values)

**New enums (2):** `ticket_message_type`, `escalation_status`

**Extended table:** `support_tickets` — 12 new columns (categoryId, departmentId, unregisteredName/Phone/Location, resolutionSummary, resolvedById, reopenedAt/ById, reopenCount, relatedEnquiryId)

**New tables (6):** `customer_care_categories` (pre-seeded 10 defaults), `customer_care_messages`, `customer_care_status_history`, `customer_care_assignment_history`, `customer_care_escalations`, `customer_care_sla_configs`

**Safe migration:** New columns on `support_tickets` are all nullable or have defaults. No existing data modified.
