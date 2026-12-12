# PADP Digital — Database Architecture

This document describes the PADP Digital database design: models, relationships, constraints, geographical hierarchy and important design decisions.

> **Status:** Phase 2 — Foundation schema. All models are defined. Business logic APIs are added in later phases (B3–B9).

---

## 1. Database platform

| Setting | Value |
|---|---|
| Engine | PostgreSQL |
| Hosting | Aiven PostgreSQL (managed cloud) |
| ORM | Prisma 5 |
| Connection | Via `DATABASE_URL` environment variable |
| SSL | Required in production (`?sslmode=require`) |

---

## 2. Schema conventions

| Convention | Rule |
|---|---|
| Primary keys | `String @id @default(uuid())` — UUID v4 |
| Table names | `snake_case` via `@@map()` |
| Column names | `snake_case` via `@map()` |
| Model names | `PascalCase` |
| Field names | `camelCase` in Prisma |
| Timestamps | `createdAt DateTime @default(now())` + `updatedAt DateTime @updatedAt` on all models |
| Soft deletes | `deletedAt DateTime?` on `users`, `farmers` |
| FK indexes | Explicit `@@index([fkField])` on every foreign-key column |
| Cascades | `Restrict` for important records (farmers, users) — no silent data loss |
| Nullability | Nullable only where `null` genuinely means "unknown" or "not applicable" |

---

## 3. Geographical hierarchy

The confirmed operational hierarchy for PADP Digital:

```
State / Headquarters
└── Zone                 (managed by Zonal Programme Manager)
     └── Block           (supervised by BES/BEA — [REQUIRES PADP VALIDATION])
          └── Cell        (served by Village Extension Agent)
               └── Village / Community
                    └── Farmer Group
                         └── Individual Farmer
```

> **[REQUIRES PADP VALIDATION]** — official zone names, block names, cell names and counts must be confirmed with PADP before production use. The seed data contains demonstration records only.

---

## 4. Models

### Core identity and access

#### `users`
Platform staff accounts. Farmers do not need a User account.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `email` | String? | Unique when set |
| `phoneNumber` | String? | Unique when set |
| `fullName` | String | Required |
| `role` | StaffRole enum | Required — see role list |
| `status` | AccountStatus | ACTIVE / INACTIVE / SUSPENDED |
| `isVerified` | Boolean | Email/account verification |
| `passwordHash` | String? | Only if password auth is used (Phase 3) |
| `googleId` | String? | Unique — set after Google OAuth sign-in (Phase 3) |
| `deletedAt` | DateTime? | Soft delete |

#### `sessions`
One row per active login session. Managed by Phase 3 (authentication).

#### `audit_logs`
Append-only. Records sensitive institutional actions. Never update or delete rows.

---

### Organisational structure

#### `departments`
PADP headquarters units. Names and codes are configurable — not hardcoded.

> **[REQUIRES PADP VALIDATION]** — official department names must be confirmed.

#### `zones`, `blocks`, `cells`, `villages`
Hierarchical geography: Zone → Block → Cell → Village.

Key constraints:
- Block names are unique within a zone `@@unique([name, zoneId])`
- Cell names are unique within a block `@@unique([name, blockId])`
- A block cannot exist without a zone (`onDelete: Restrict`)
- A cell cannot exist without a block (`onDelete: Restrict`)

#### `staff_assignments`
Links a user to a geographical scope. A user may have multiple assignments over time. Only one should be `isActive = true` at a time.

---

### Farmer registry

#### `farmers`
Central farmer profile. Independent from `users` — farmers do not need a login account.

Key fields:
- `farmerCode` — unique, system-generated, immutable after assignment
- `verificationStatus` — PENDING → VERIFIED / REJECTED / SUSPENDED
- `registeredById` — the staff member who created the record
- `deletedAt` — soft delete, record retained for audit

#### `farms`
One farmer may have multiple farms. Each farm is linked to a cell and optionally a village.

#### `farmer_groups`
Group names are unique within a cell `@@unique([name, cellId])`.

#### `farmer_group_members`
Junction table. A farmer may belong to multiple groups. No duplicate active membership per group is enforced by the application layer (no database unique constraint because `leftAt` nullable complicates it).

---

### Extension services

#### `extension_visits`
Records a field visit by an officer to a farmer. Linked to the farm visited (optional).

#### `visit_recommendations`
One-to-many on a visit. Cascades on visit delete (visit removal removes its recommendations).

#### `follow_ups`
Tracks follow-up tasks arising from a visit or query. `dueDate` and `status` drive reporting.

#### `farmer_queries`
Questions or support requests submitted by farmers. Assigned to an officer for response.

#### `advisories`
Published agricultural guidance. `slug` is unique. Status: DRAFT → PUBLISHED → ARCHIVED.

---

### Programmes

#### `programmes`
Institutional interventions. `code` is unique. `targetZones` is a JSON array of zone IDs.

#### `programme_beneficiaries`
`@@unique([programmeId, farmerId])` prevents duplicate enrolment of the same farmer in the same programme.

---

### Notifications

#### `notifications`
Supports both user-addressed and farmer-addressed notifications. Linked to a reference entity via `referenceId` / `referenceType` (polymorphic reference — no FK constraint, resolved in application code).

---

### Customer care

#### `support_tickets`
`ticketReference` is system-generated and unique. Closed tickets are never deleted.

#### `ticket_responses`
`isInternalNote = true` responses are staff-only and must not be shown to the farmer.

---

## 5. Enumerations

| Enum | Values |
|---|---|
| `AccountStatus` | ACTIVE, INACTIVE, SUSPENDED |
| `StaffRole` | ADMIN, PROGRAMME_MANAGER, DEPARTMENT_HEAD, ZONAL_PROGRAMME_MANAGER, ZEO, ZPO, AEO, SMS, BES, BEA, VEA, INPUT_OFFICER, REGISTRATION_OFFICER, MONITORING_OFFICER, CUSTOMER_CARE |
| `VerificationStatus` | PENDING, VERIFIED, REJECTED, SUSPENDED |
| `LandOwnership` | OWNED, LEASED, COMMUNAL, OTHER |
| `GroupMemberRole` | MEMBER, LEADER, SECRETARY |
| `VisitType` | SCHEDULED, UNSCHEDULED, FOLLOW_UP |
| `FollowUpStatus` | PENDING, COMPLETED, OVERDUE, CANCELLED |
| `AdvisoryStatus` | DRAFT, PUBLISHED, ARCHIVED |
| `QueryChannel` | IN_APP, USSD, IN_PERSON, PHONE |
| `QueryStatus` | OPEN, IN_PROGRESS, RESOLVED, CLOSED |
| `ProgrammeStatus` | DRAFT, ACTIVE, COMPLETED, CANCELLED |
| `BeneficiaryStatus` | ACTIVE, COMPLETED, WITHDRAWN |
| `NotificationStatus` | UNREAD, READ, ARCHIVED |
| `NotificationChannel` | IN_APP, EMAIL, SMS |
| `TicketStatus` | OPEN, ASSIGNED, IN_PROGRESS, ESCALATED, RESOLVED, CLOSED |
| `TicketPriority` | LOW, MEDIUM, HIGH, URGENT |
| `TicketChannel` | IN_APP, USSD, PHONE, IN_PERSON |

> **[REQUIRES PADP VALIDATION]** — StaffRole values are working placeholders. Confirm official PADP titles before production deployment.

---

## 6. Important constraints summary

| Constraint | Table | Type |
|---|---|---|
| Unique farmer code | `farmers.farmer_code` | `@unique` |
| Unique user email | `users.email` | `@unique` |
| Unique user phone | `users.phone_number` | `@unique` |
| Unique Google ID | `users.google_id` | `@unique` |
| Block name unique in zone | `blocks` | `@@unique([name, zoneId])` |
| Cell name unique in block | `cells` | `@@unique([name, blockId])` |
| Group name unique in cell | `farmer_groups` | `@@unique([name, cellId])` |
| One enrolment per farmer per programme | `programme_beneficiaries` | `@@unique([programmeId, farmerId])` |
| Unique session token | `sessions.session_token` | `@unique` |
| Unique ticket reference | `support_tickets.ticket_reference` | `@unique` |
| Unique advisory slug | `advisories.slug` | `@unique` |
| Department code unique | `departments.code` | `@unique` |
| Zone code unique | `zones.code` | `@unique` |
| Block code unique | `blocks.code` | `@unique` |
| Cell code unique | `cells.code` | `@unique` |
| Programme code unique | `programmes.code` | `@unique` |

---

## 7. Prisma commands

```bash
# Generate the TypeScript client after any schema change
npm run db:generate

# Create a new migration (development)
npx prisma migrate dev --name describe_your_change

# Apply migrations to production (Render release command)
npx prisma migrate deploy

# Check migration status
npx prisma migrate status

# Open Prisma Studio (browser-based data viewer)
npm run db:studio

# Run the development seed
npm run db:seed
```

---

## 8. Aiven connection requirements

- `DATABASE_URL` must include `?sslmode=require`
- Prisma uses connection pooling via URL parameters: `?connection_limit=5&pool_timeout=30`
- Do not use the Aiven `avnadmin` superuser as the application user in production — create a dedicated application user with minimum permissions
- Restrict Aiven IP allowlist to Render's outbound IPs in production

---

## 9. What is NOT in this schema

Agricultural Input and Inventory Management has been permanently removed from PADP Digital scope. The following tables **do not exist and must never be added**:

- `agricultural_inputs`
- `stores`
- `stock_transactions`
- `input_programmes`
- `input_applications`
- `input_allocations`
- `input_collections`

---

## 10. Institutional decisions requiring PADP confirmation

The following items are working design placeholders that must be validated with PADP before production deployment:

1. **Official department names** — the seed creates a demo department only.
2. **Official zone, block and cell names, codes and counts** — demo records are prefixed `[DEMO]`.
3. **Staff role titles** — `StaffRole` enum values (ZEO, ZPO, BES, BEA, VEA, etc.) reflect historical/research sources and user confirmations but have not been audited against a current PADP organogram.
4. **Reporting lines** — which roles report to which is encoded in `StaffAssignment`; the exact lines require PADP confirmation.
5. **Farmer code format** — suggested format `PADP-{ZONE_CODE}-{SEQ}` requires PADP approval.
6. **Gender and date-of-birth collection** — currently nullable; PADP must confirm whether these are required operationally.
7. **National ID collection** — currently nullable; collect only with documented operational need.
8. **Abbreviations FNT, MTP, SPAT** — full forms not confirmed; not added to the system.
