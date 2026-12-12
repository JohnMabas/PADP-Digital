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
