# PADP Digital — Backend Engineering Specification

> **Permanent reference document for all backend development.**
> Read this file before beginning any implementation phase.
> Do not modify this document without explicit authorisation.

---

## Table of Contents

1. [Project Purpose and Backend Responsibilities](#1-project-purpose-and-backend-responsibilities)
2. [Confirmed Backend Technology Stack](#2-confirmed-backend-technology-stack)
3. [Backend Architecture](#3-backend-architecture)
4. [Folder and Module Organisation](#4-folder-and-module-organisation)
5. [TypeScript Conventions](#5-typescript-conventions)
6. [Express.js Conventions](#6-expressjs-conventions)
7. [Prisma ORM Conventions](#7-prisma-orm-conventions)
8. [Joi Validation Standards](#8-joi-validation-standards)
9. [PostgreSQL Database Architecture](#9-postgresql-database-architecture)
10. [Database Entities and Relationships](#10-database-entities-and-relationships)
11. [Migration and Seed Data Strategy](#11-migration-and-seed-data-strategy)
12. [Authentication Architecture](#12-authentication-architecture)
13. [Google OAuth Integration](#13-google-oauth-integration)
14. [Secure Session and Cookie Management](#14-secure-session-and-cookie-management)
15. [Role-Based Access Control](#15-role-based-access-control)
16. [Geographical Permissions](#16-geographical-permissions)
17. [Organisational Management](#17-organisational-management)
18. [Farmer Registry](#18-farmer-registry)
19. [Extension Services](#19-extension-services)
20. [Agricultural Input Management](#20-agricultural-input-management)
21. [Stock Ledger and Inventory Transactions](#21-stock-ledger-and-inventory-transactions)
22. [Programme Management](#22-programme-management)
23. [Reporting and Analytics](#23-reporting-and-analytics)
24. [Notifications](#24-notifications)
25. [Brevo Email Integration](#25-brevo-email-integration)
26. [Cloudinary Integration](#26-cloudinary-integration)
27. [Google Gemini Integration](#27-google-gemini-integration)
28. [AI-Assisted Search](#28-ai-assisted-search)
29. [USSD Architecture](#29-ussd-architecture)
30. [Farmer Customer Care](#30-farmer-customer-care)
31. [API Design Standards](#31-api-design-standards)
32. [Error Handling](#32-error-handling)
33. [Logging and Monitoring](#33-logging-and-monitoring)
34. [Security Requirements](#34-security-requirements)
35. [Data Protection Requirements](#35-data-protection-requirements)
36. [Automated Testing](#36-automated-testing)
37. [Performance Optimisation](#37-performance-optimisation)
38. [Aiven PostgreSQL Configuration](#38-aiven-postgresql-configuration)
39. [Render Deployment](#39-render-deployment)
40. [Environment Variable Management](#40-environment-variable-management)
41. [MVP Acceptance Criteria](#41-mvp-acceptance-criteria)
42. [Phase-by-Phase Development Roadmap](#42-phase-by-phase-development-roadmap)
43. [Permanent Development Rules](#43-permanent-development-rules)

---

## 1. Project Purpose and Backend Responsibilities

### Platform identity

PADP Digital is an integrated agricultural management and extension platform built to support the **Plateau Agricultural Development Programme (PADP)** in Plateau State, Nigeria. It digitises farmer registration, extension service coordination, agricultural input distribution, programme monitoring and institutional reporting.

> **Important:** PADP Digital is a prototype platform in active development. It must not be represented as an officially adopted PADP government system until PADP validates the data, workflows, organogram and institutional policies, and formally authorises deployment.

### Backend responsibilities

The backend is the authoritative layer for all data, security, business logic and institutional workflows. It must:

- Authenticate and authorise every incoming request server-side.
- Own all role-based access control decisions. Never trust frontend role claims.
- Validate all incoming data using Joi before it reaches business logic.
- Manage all database reads, writes, transactions and migrations through Prisma.
- Expose a clean REST API to the Next.js frontend and any future integrations.
- Integrate securely with Cloudinary (media storage), Brevo (email), Google Gemini (AI/multilingual) and Google OAuth (authentication).
- Maintain a complete, auditable record of sensitive institutional actions.
- Enforce geographical access scopes: a field officer may only access records within their assigned zone, block or cell.
- Protect personally identifiable farmer information.
- Never hardcode credentials, secrets or API keys. All secrets live in environment variables.

---

## 2. Confirmed Backend Technology Stack

| Concern | Technology | Purpose |
|---|---|---|
| Runtime | Node.js (LTS) | Server-side JavaScript execution |
| Framework | Express.js | HTTP routing and middleware pipeline |
| Language | TypeScript (strict mode) | Type-safe backend code |
| Database | PostgreSQL | Relational data store — single source of truth |
| ORM | Prisma ORM | Database schema, queries, migrations, type safety |
| Validation | Joi | Request body, parameter and query validation |
| Database hosting | Aiven PostgreSQL | Managed cloud PostgreSQL |
| Backend hosting | Render | Production deployment |
| Media storage | Cloudinary | Image and file storage |
| AI / multilingual | Google Gemini API | Language detection, translation, AI-assisted search |
| Email | Brevo | Transactional and notification emails |
| Authentication | Google OAuth 2.0 | User sign-in |
| Session management | Secure HTTP-only cookie sessions | Server-side session state |

Do not substitute any approved technology without explicit confirmation.

---

## 3. Backend Architecture

### Layer diagram

```
Client (Next.js Frontend)
        │
        │  HTTPS REST API  (JSON)
        ▼
┌─────────────────────────────────────────────────────┐
│                    Express Application               │
│                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │ Middleware│  │  Routes  │  │   Controllers    │  │
│  │  pipeline │  │ (by mod) │  │  (thin handlers) │  │
│  └──────────┘  └──────────┘  └──────────────────┘  │
│                                    │                │
│                           ┌────────▼────────┐       │
│                           │    Services     │       │
│                           │  (business logic)│      │
│                           └────────┬────────┘       │
│                                    │                │
│                           ┌────────▼────────┐       │
│                           │  Prisma Client  │       │
│                           └────────┬────────┘       │
└────────────────────────────────────┼───────────────┘
                                     │
                           ┌─────────▼─────────┐
                           │  Aiven PostgreSQL  │
                           └───────────────────┘

External integrations:
  Cloudinary ◄── Media service
  Brevo      ◄── Email service
  Gemini API ◄── AI / multilingual service
  Google OAuth◄── Authentication
```

### Architectural principles

- **Controller–Service–Repository separation.** Controllers handle HTTP concerns only (parse request, call service, return response). Services contain all business logic. Data access goes through Prisma inside services or dedicated repository utilities.
- **Validation at the boundary.** Joi middleware validates every incoming request before it reaches any controller. Invalid requests never touch business logic or the database.
- **Authorisation at every route.** Authentication and RBAC middleware run before every protected handler. Authorisation decisions are always made on the backend.
- **Single source of truth.** PostgreSQL through Prisma is the only place data is written. No business data lives only in a cookie, a cache or a third-party service record.
- **Fail safely.** On unexpected errors, return a structured error response, log the full error server-side, and never expose stack traces or database internals to the client.
- **Environment parity.** The same codebase runs in development, staging and production. Differences are controlled only through environment variables.

---

## 4. Folder and Module Organisation

```
backend/
├── src/
│   ├── app.ts                    # Express app setup, middleware registration
│   ├── server.ts                 # HTTP server startup, graceful shutdown
│   ├── config/
│   │   ├── env.ts                # Validated environment variable access
│   │   ├── database.ts           # Prisma client singleton
│   │   ├── cloudinary.ts         # Cloudinary SDK configuration
│   │   ├── gemini.ts             # Gemini API client configuration
│   │   └── brevo.ts              # Brevo API configuration
│   ├── middleware/
│   │   ├── authenticate.ts       # Verify session, attach user to req
│   │   ├── authorize.ts          # Role and permission checks
│   │   ├── validate.ts           # Joi validation middleware factory
│   │   ├── rateLimiter.ts        # Express-rate-limit configuration
│   │   ├── errorHandler.ts       # Global error handler
│   │   └── requestLogger.ts      # Request/response logging
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   └── auth.validation.ts
│   │   ├── organisation/
│   │   │   ├── organisation.routes.ts
│   │   │   ├── organisation.controller.ts
│   │   │   ├── organisation.service.ts
│   │   │   └── organisation.validation.ts
│   │   ├── farmers/
│   │   │   ├── farmers.routes.ts
│   │   │   ├── farmers.controller.ts
│   │   │   ├── farmers.service.ts
│   │   │   └── farmers.validation.ts
│   │   ├── extension/
│   │   │   ├── extension.routes.ts
│   │   │   ├── extension.controller.ts
│   │   │   ├── extension.service.ts
│   │   │   └── extension.validation.ts
│   │   ├── inputs/
│   │   │   ├── inputs.routes.ts
│   │   │   ├── inputs.controller.ts
│   │   │   ├── inputs.service.ts
│   │   │   ├── inputs.validation.ts
│   │   │   └── inventory.service.ts   # Stock ledger logic
│   │   ├── programmes/
│   │   │   ├── programmes.routes.ts
│   │   │   ├── programmes.controller.ts
│   │   │   ├── programmes.service.ts
│   │   │   └── programmes.validation.ts
│   │   ├── reporting/
│   │   │   ├── reporting.routes.ts
│   │   │   ├── reporting.controller.ts
│   │   │   └── reporting.service.ts
│   │   ├── notifications/
│   │   │   ├── notifications.routes.ts
│   │   │   ├── notifications.controller.ts
│   │   │   ├── notifications.service.ts
│   │   │   └── email.service.ts       # Brevo integration
│   │   ├── customercare/
│   │   │   ├── customercare.routes.ts
│   │   │   ├── customercare.controller.ts
│   │   │   ├── customercare.service.ts
│   │   │   └── customercare.validation.ts
│   │   ├── search/
│   │   │   ├── search.routes.ts
│   │   │   ├── search.controller.ts
│   │   │   └── search.service.ts      # AI-assisted search via Gemini
│   │   ├── ussd/
│   │   │   ├── ussd.routes.ts
│   │   │   ├── ussd.controller.ts
│   │   │   └── ussd.service.ts
│   │   └── media/
│   │       ├── media.routes.ts
│   │       ├── media.controller.ts
│   │       └── media.service.ts       # Cloudinary operations
│   ├── shared/
│   │   ├── types/
│   │   │   ├── express.d.ts           # Augmented Express Request types
│   │   │   ├── auth.types.ts
│   │   │   └── api.types.ts
│   │   ├── utils/
│   │   │   ├── farmerCode.ts          # Unique farmer ID generator
│   │   │   ├── pagination.ts          # Cursor/offset pagination helpers
│   │   │   ├── audit.ts               # Audit log writer
│   │   │   └── response.ts            # Standardised API response builders
│   │   └── constants/
│   │       ├── roles.ts
│   │       └── permissions.ts
│   └── health/
│       └── health.controller.ts
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .env.example
├── .eslintrc.json
├── .prettierrc
├── jest.config.ts
├── tsconfig.json
└── package.json
```

---

## 5. TypeScript Conventions

- Use `strict: true` in `tsconfig.json`. All files must compile with no errors.
- Prefer `interface` for object shapes that describe data structures. Use `type` for unions, intersections and utility types.
- Never use `any`. Use `unknown` for genuinely unknown values and narrow with type guards.
- Annotate all function parameters and return types explicitly. Do not rely solely on inference for public-facing functions.
- Use `readonly` where properties must not be mutated after construction.
- Augment `express.Request` in `src/shared/types/express.d.ts` to include `req.user` (authenticated user payload) and `req.session`.
- Use `enum` sparingly; prefer `const` objects with `as const` for simple value sets that need to be iterable.
- All Prisma-generated types are preferred for database entity shapes. Do not duplicate type definitions that Prisma already provides.
- Barrel exports (`index.ts`) may be used in `shared/` to group re-exports. Avoid barrel exports in module directories to keep imports traceable.
- Never import directly from `@prisma/client` in controllers or routes. Access Prisma through the service layer or the shared database config singleton.

---

## 6. Express.js Conventions

### Middleware registration order (app.ts)

1. `helmet()` — security headers
2. `cors()` — configured CORS for the frontend origin
3. `express.json()` — JSON body parsing with a size limit (`10kb` default)
4. `express.urlencoded()` — URL-encoded bodies
5. `cookieParser()` — cookie parsing (required for session cookies)
6. `session()` — session middleware (backed by PostgreSQL session store)
7. `requestLogger` — log every request
8. `rateLimiter` — global rate limiting
9. Route registration — all module routers
10. `404 handler` — catch unmatched routes
11. `errorHandler` — global error handler (must be last)

### Route design

- All routes use the `/api/v1/` prefix.
- Routes are defined in module route files and registered in `app.ts`.
- Route files only define path patterns and attach middleware and controller methods. No business logic in route files.
- Route parameter names are camelCase in TypeScript but kebab-case in URL paths where multi-word (e.g., `/farmer-groups/:groupId`).

### Controller conventions

- Controllers are thin. They receive a validated request, call the appropriate service method, and return a standardised response.
- Controllers never query the database directly.
- Controllers must catch service errors and pass them to `next(error)` using try/catch or a wrapper utility.
- Use `async/await`. Never use `.then()/.catch()` chains in controllers.

### Response format

All API responses use this envelope:

```typescript
// Success
{
  "success": true,
  "data": { ... },          // the payload
  "meta": {                 // optional — pagination, filters
    "total": 120,
    "page": 1,
    "pageSize": 20
  },
  "message": "..."          // optional human-readable message
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",   // machine-readable code
    "message": "...",             // human-readable summary
    "details": [ ... ]            // optional — validation detail array
  }
}
```

---

## 7. Prisma ORM Conventions

### Responsibilities of Prisma

Prisma is used exclusively for:

- Database schema definition (`schema.prisma`).
- Generating and applying database migrations.
- Type-safe query construction (`prisma.farmer.findMany(...)` etc.).
- Defining and enforcing model relationships.
- Database transactions (`prisma.$transaction()`).
- Type-safe access to all database entities.

Prisma is **not** responsible for validating incoming HTTP request data. That is Joi's job.

### Client singleton

```typescript
// src/config/database.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['warn', 'error'],
});

export default prisma;
```

Import `prisma` from this singleton in all service files. Never instantiate `new PrismaClient()` elsewhere.

### Schema conventions

- Table names use `snake_case` via `@@map("table_name")`.
- Model names use `PascalCase`.
- Field names use `camelCase` in Prisma; mapped to `snake_case` columns via `@map("column_name")`.
- All models have a UUID primary key: `id String @id @default(uuid())`.
- All models have `createdAt DateTime @default(now())` and `updatedAt DateTime @updatedAt`.
- Soft deletes: sensitive records (farmers, staff, applications) use `deletedAt DateTime?`. Do not hard-delete these records.
- All foreign keys are explicitly named.
- Use `@unique` and `@@unique` constraints for fields that must be unique (e.g., farmer code, user email).
- Use `@@index` for fields frequently used in `WHERE` clauses or `ORDER BY`.

### Query conventions

- Always select only the fields needed. Avoid `SELECT *` patterns that over-fetch data.
- Use `include` for related models only when the relation data is genuinely needed for the response.
- For large datasets, always use cursor-based pagination or limit/offset with an explicit `take` value.
- Never paginate by fetching all records and slicing in JavaScript.
- Use `prisma.$transaction()` for any operation that modifies more than one table or requires a consistent read-then-write (stock allocation, collection recording).

### Migration discipline

- Run `prisma migrate dev` during development. Each migration must have a descriptive name.
- Run `prisma migrate deploy` during production deployment. Never run `migrate dev` in production.
- Do not edit existing migration files after they have been applied. Create a new migration.
- Document every migration in a `MIGRATIONS.md` file at the project root with: migration name, date, what it changes, and any related seed changes.

---

## 8. Joi Validation Standards

### Responsibilities of Joi

Joi validates all incoming data at the request boundary. It is used for:

- Request body validation.
- URL path parameter validation (`:farmerId`, `:zoneId`, etc.).
- Query string parameter validation (pagination, filters, date ranges).
- Authentication input validation (OAuth callback parameters).
- Farmer registration field validation.
- Staff information validation.
- Agricultural input data validation.
- Inventory operation validation.
- Programme data validation.
- All other incoming API data.

Joi is **not** responsible for database access, schema enforcement or business logic. Those are Prisma's and the service layer's jobs.

### Validation middleware factory

```typescript
// src/middleware/validate.ts
import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';

type ValidateTarget = 'body' | 'params' | 'query';

export const validate = (schema: Joi.ObjectSchema, target: ValidateTarget = 'body') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req[target], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed.',
          details: error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message,
          })),
        },
      });
      return;
    }

    req[target] = value;
    next();
  };
};
```

### Schema organisation

Validation schemas are co-located with their module in `<module>.validation.ts`. Each file exports named schema constants:

```typescript
// Example: src/modules/farmers/farmers.validation.ts
import Joi from 'joi';

export const createFarmerSchema = Joi.object({ ... });
export const updateFarmerSchema = Joi.object({ ... });
export const farmerQuerySchema = Joi.object({ ... });
export const farmerParamsSchema = Joi.object({
  farmerId: Joi.string().uuid().required(),
});
```

### Validation rules

Apply these rules consistently across all schemas:

- **Required vs optional.** Mark every field explicitly as `.required()` or `.optional()`.
- **Data types.** Use `.string()`, `.number()`, `.boolean()`, `.date()`, `.array()`, `.object()` explicitly.
- **String lengths.** Apply `.min()` and `.max()` to all string fields. Names: max 100. Descriptions: max 1000. Notes: max 5000.
- **Formats.** Phone numbers: validate against a Nigerian phone number pattern. Email: use `.email()`. UUIDs: use `.uuid()`.
- **Ranges.** Farm size in hectares: min 0.01, max 10000. Quantities: min 0. Ages and dates: validate plausible ranges.
- **Allowed values.** Use `.valid(...allowedValues)` for enumerated fields like gender, status and role.
- **Nested objects.** Validate nested objects with nested `Joi.object()` schemas.
- **Arrays.** Validate array items with `.items()` and apply `.min()` and `.max()` on array length where appropriate.
- **Sanitisation.** Use `stripUnknown: true` on all schemas to remove fields not defined in the schema.
- **Conversion.** Use `convert: true` to allow Joi to coerce compatible types (e.g., string "123" to number 123 for query params).
- **Custom messages.** Provide `.messages()` overrides for validation messages that will be shown to end users.

### Validation must run before controllers

Apply validation middleware directly in route definitions:

```typescript
router.post(
  '/farmers',
  authenticate,
  authorize(['ADMIN', 'REGISTRATION_OFFICER']),
  validate(createFarmerSchema, 'body'),
  farmersController.createFarmer
);
```

Invalid requests are rejected at the validation middleware and never reach the controller.

---

## 9. PostgreSQL Database Architecture

### Design principles

- PostgreSQL is the single source of truth for all platform records.
- Use normalised relational design. Avoid storing JSON blobs for data that needs to be queried, filtered or aggregated.
- Use `JSONB` only for genuinely variable metadata that does not need column-level querying.
- Enforce referential integrity with explicit foreign keys.
- Use `CHECK` constraints in Prisma via `@@check` where applicable, or add them in raw migration SQL.
- Use `NOT NULL` by default. Only mark columns nullable when null genuinely represents "unknown" or "not applicable".
- Use PostgreSQL native types: `TIMESTAMPTZ` for all timestamps, `NUMERIC` for financial or precision decimal values.
- All primary keys are UUID v4 (`gen_random_uuid()` or application-generated).

### Indexing strategy

Index every foreign key column. Prisma does not automatically create foreign key indexes.

Index columns frequently used in:
- `WHERE` clauses (e.g., `farmer_code`, `status`, `zone_id`, `created_at`)
- `ORDER BY` clauses
- `JOIN` conditions
- Full-text search columns (use `GIN` index on `tsvector` columns)

Review `EXPLAIN ANALYZE` output during development for any query that operates on large tables.

### Connection management

- Use Prisma's connection pooling. Configure `connection_limit` via the `DATABASE_URL` query parameter.
- For Aiven PostgreSQL, the `DATABASE_URL` must include `?sslmode=require`.
- Do not open raw `pg` connections alongside Prisma unless absolutely necessary (e.g., for a specific migration task).

### Transaction rules

Always use `prisma.$transaction()` for:

- Stock allocation (read available balance → write allocation → write stock transaction).
- Input collection recording (validate no duplicate collection → write collection → write stock deduction transaction).
- Any workflow that updates more than one table and must remain consistent.

---

## 10. Database Entities and Relationships

The following entities are proposed. Final column definitions will be elaborated per implementation phase. All titles, roles and reporting lines marked **[REQUIRES PADP VALIDATION]** must be confirmed with PADP before production deployment.

### Core identity and access

**users**
- id, email (unique), name, googleId (unique, nullable), passwordHash (nullable), role, isActive, isVerified, profilePhotoUrl, profilePhotoPublicId, lastLoginAt, createdAt, updatedAt, deletedAt
- Roles: `PROGRAMME_MANAGER`, `DEPARTMENT_HEAD`, `ZONAL_PROGRAMME_MANAGER`, `ZEO`, `ZPO`, `AEO`, `SMS`, `BES`, `BEA`, `VEA`, `INPUT_OFFICER`, `MONITORING_OFFICER`, `REGISTRATION_OFFICER`, `FARMER`, `ADMIN`, `CUSTOMER_CARE` **[role list requires PADP validation]**

**sessions**
- id, userId (FK→users), sessionToken (unique), ipAddress, userAgent, expiresAt, createdAt, revokedAt

**audit_logs**
- id, userId (FK→users, nullable for system), action, entityType, entityId, previousValue (JSONB), newValue (JSONB), ipAddress, userAgent, createdAt

### Organisational structure **[REQUIRES PADP VALIDATION — confirm names, counts and hierarchy]**

**departments** (headquarters units)
- id, name (unique), code (unique), description, headUserId (FK→users, nullable), isActive, createdAt, updatedAt

**zones**
- id, name (unique), code (unique), description, isActive, createdAt, updatedAt

**blocks**
- id, name, code (unique), zoneId (FK→zones), description, isActive, createdAt, updatedAt
- @@unique([name, zoneId])

**cells**
- id, name, code (unique), blockId (FK→blocks), description, isActive, createdAt, updatedAt
- @@unique([name, blockId])

**villages**
- id, name, cellId (FK→cells), description, isActive, createdAt, updatedAt

**staff_assignments**
- id, userId (FK→users), departmentId (FK→departments, nullable), zoneId (FK→zones, nullable), blockId (FK→blocks, nullable), cellId (FK→cells, nullable), role, assignedAt, endedAt (nullable), isActive, createdAt, updatedAt
- Relationship: determines what geographical scope a user can access.

### Farmer registry

**farmers**
- id, farmerCode (unique — system-generated), firstName, lastName, otherName (nullable), gender, dateOfBirth (nullable), phoneNumber, alternativePhone (nullable), email (nullable), profilePhotoUrl (nullable), profilePhotoPublicId (nullable), nationalIdNumber (nullable), verificationStatus (`PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`), verifiedById (FK→users, nullable), verifiedAt (nullable), isActive, registeredById (FK→users), createdAt, updatedAt, deletedAt

**farms**
- id, farmerId (FK→farmers), name (nullable), cellId (FK→cells), villageId (FK→villages, nullable), landSizeHectares, landOwnership (`OWNED`, `LEASED`, `COMMUNAL`, `OTHER`), gpsLatitude (nullable), gpsLongitude (nullable), soilType (nullable), irrigated (Boolean), primaryCrop, otherCrops (JSONB array), notes (nullable), isActive, createdAt, updatedAt

**farmer_groups**
- id, name (unique within cell), cellId (FK→cells), contactFarmerId (FK→farmers, nullable), description (nullable), isActive, createdAt, updatedAt

**farmer_group_members**
- id, groupId (FK→farmer_groups), farmerId (FK→farmers), joinedAt, leftAt (nullable), role (`MEMBER`, `LEADER`, `SECRETARY`)
- @@unique([groupId, farmerId]) where leftAt IS NULL — no duplicate active membership

### Extension services

**extension_officer_assignments**
- id, officerId (FK→users), cellId (FK→cells), blockId (FK→blocks, nullable), assignedAt, endedAt (nullable), isActive, createdAt, updatedAt

**extension_visits**
- id, officerId (FK→users), farmerId (FK→farmers), visitDate, visitType (`SCHEDULED`, `UNSCHEDULED`, `FOLLOW_UP`), purposeNotes, observations (nullable), weatherConditions (nullable), gpsLatitude (nullable), gpsLongitude (nullable), createdAt, updatedAt

**visit_recommendations**
- id, visitId (FK→extension_visits), recommendation, followUpRequired (Boolean), followUpDueDate (nullable), createdAt, updatedAt

**follow_ups**
- id, visitId (FK→extension_visits), officerId (FK→users), completedAt (nullable), status (`PENDING`, `COMPLETED`, `OVERDUE`, `CANCELLED`), notes (nullable), createdAt, updatedAt

**farmer_queries**
- id, farmerId (FK→farmers), assignedOfficerId (FK→users, nullable), queryText, queryChannel (`IN_APP`, `USSD`, `IN_PERSON`), status (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`), resolvedAt (nullable), resolutionNotes (nullable), createdAt, updatedAt

**advisories**
- id, authorId (FK→users), title, slug (unique), content, topic, targetCrop (nullable), targetZoneIds (JSONB — array of zone IDs, empty = all zones), status (`DRAFT`, `PUBLISHED`, `ARCHIVED`), publishedAt (nullable), createdAt, updatedAt

### Agricultural input management

**agricultural_inputs** (the catalogue)
- id, name (unique), code (unique), category (`FERTILIZER`, `SEED`, `PESTICIDE`, `HERBICIDE`, `EQUIPMENT`, `OTHER`), description, unit (`KG`, `BAG_50KG`, `LITRE`, `UNIT`, `PIECE`), photoUrl (nullable), photoPublicId (nullable), isActive, createdAt, updatedAt

**stores**
- id, name (unique), zoneId (FK→zones, nullable — null = central store), location (nullable), managerId (FK→users, nullable), isActive, createdAt, updatedAt

**stock_transactions** (the inventory ledger — the authoritative inventory record)
- id, storeId (FK→stores), inputId (FK→agricultural_inputs), transactionType (`RECEIPT`, `ALLOCATION`, `COLLECTION`, `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`, `REVERSAL`, `TRANSFER_IN`, `TRANSFER_OUT`), quantity (Decimal — positive for in, negative for out), referenceId (nullable — links to allocation or collection record), referenceType (nullable), notes (nullable), performedById (FK→users), verifiedById (FK→users, nullable), createdAt
- This table is **append-only**. Never update or delete rows. Use REVERSAL transactions to correct errors.

**input_programmes**
- id, name, inputId (FK→agricultural_inputs), storeId (FK→stores), season, totalQuantityAvailable (Decimal — initial stock assigned), applicationOpenDate, applicationCloseDate, status (`DRAFT`, `OPEN`, `CLOSED`, `COMPLETED`), eligibilityNotes (nullable), maxQuantityPerFarmer (Decimal), createdById (FK→users), createdAt, updatedAt

**input_applications**
- id, programmeId (FK→input_programmes), farmerId (FK→farmers), applicationReference (unique — system-generated), requestedQuantity (Decimal), status (`PENDING`, `APPROVED`, `REJECTED`, `ALLOCATED`, `COLLECTED`, `CANCELLED`), reviewedById (FK→users, nullable), reviewedAt (nullable), rejectionReason (nullable), notes (nullable), createdAt, updatedAt

**input_allocations**
- id, applicationId (FK→input_applications, unique), allocatedQuantity (Decimal), allocatedById (FK→users), allocatedAt, stockTransactionId (FK→stock_transactions), notes (nullable), createdAt

**input_collections**
- id, allocationId (FK→input_allocations, unique — prevents duplicate collection), collectedQuantity (Decimal), collectedAt, recordedById (FK→users), collectionPoint (nullable), farmerSignatureUrl (nullable), stockTransactionId (FK→stock_transactions), notes (nullable), createdAt

### Programme management

**programmes**
- id, name, code (unique), description, programmeType, startDate, endDate (nullable), zoneIds (JSONB), status (`DRAFT`, `ACTIVE`, `COMPLETED`, `CANCELLED`), managerId (FK→users), createdAt, updatedAt

**programme_beneficiaries**
- id, programmeId (FK→programmes), farmerId (FK→farmers), enrolledAt, enrolledById (FK→users), status (`ACTIVE`, `COMPLETED`, `WITHDRAWN`), notes (nullable), createdAt, updatedAt
- @@unique([programmeId, farmerId])

### Notifications and communications

**notifications**
- id, userId (FK→users), title, body, notificationType, referenceId (nullable), referenceType (nullable), isRead (Boolean, default false), readAt (nullable), createdAt

**email_delivery_logs**
- id, recipientUserId (FK→users, nullable), recipientEmail, templateId (nullable), subject, status (`PENDING`, `SENT`, `FAILED`, `BOUNCED`), providerMessageId (nullable), sentAt (nullable), failureReason (nullable), retryCount (Int, default 0), createdAt

### Customer care

**support_tickets**
- id, ticketReference (unique — system-generated), farmerId (FK→farmers, nullable), submittedByUserId (FK→users, nullable), channelSource (`IN_APP`, `USSD`, `PHONE`, `IN_PERSON`), subject, description, status (`OPEN`, `ASSIGNED`, `IN_PROGRESS`, `ESCALATED`, `RESOLVED`, `CLOSED`), priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), assignedToUserId (FK→users, nullable), assignedAt (nullable), resolvedAt (nullable), closedAt (nullable), createdAt, updatedAt

**ticket_responses**
- id, ticketId (FK→support_tickets), responderId (FK→users), responseText, isInternalNote (Boolean, default false), createdAt

---

## 11. Migration and Seed Data Strategy

### Migration rules

- Each migration corresponds to one logical schema change. Do not combine unrelated changes in a single migration.
- Name migrations descriptively: `add_farmer_verification_fields`, `create_stock_transactions_table`.
- After applying a migration in production, never modify that migration file.
- Track all migrations in `MIGRATIONS.md` at the project root.
- Include rollback notes in `MIGRATIONS.md` for destructive migrations.

### Seed data

- Seed data lives in `prisma/seed.ts`.
- Seed data is clearly labelled as **demonstration data, not official PADP records**.
- Production environments must not use seed data with fake farmer records labelled as real.
- Seed data creates:
  - Demo admin user and role accounts.
  - Sample geographical structure (1–2 zones, blocks, cells, villages) labelled as demonstration.
  - Sample agricultural input catalogue.
  - Sample programme (one input programme in DRAFT status).
  - No real personal data.
- All seed user passwords or OAuth tokens are changed before any real use.

---

## 12. Authentication Architecture

### Authentication flow

1. Frontend redirects user to the backend Google OAuth initiation endpoint.
2. Backend redirects user to Google's OAuth consent screen.
3. Google redirects back to the backend callback URL with an authorisation code.
4. Backend exchanges the code for a Google access token and ID token.
5. Backend extracts the user's Google profile (sub, email, name, picture).
6. Backend looks up or creates the user record in PostgreSQL.
7. Backend creates a server-side session record in the `sessions` table.
8. Backend sets an HTTP-only, Secure, SameSite cookie containing the session identifier.
9. Backend redirects the user to the appropriate frontend page.

### Session lifecycle

- Sessions expire after a configurable inactivity period (default: 24 hours; absolute maximum: 7 days).
- On every protected request, the backend reads the session cookie, looks up the session record in PostgreSQL, and verifies it has not expired or been revoked.
- Inactive sessions are marked expired. The `expiresAt` field is updated on each valid request (sliding expiry).
- Logout invalidates the session immediately by setting `revokedAt = NOW()`.
- Users can be force-logged-out by an admin by revoking their active sessions.

### Password authentication

If password-based login is added in a future phase:
- Hash all passwords with `bcrypt` (minimum 12 rounds).
- Never store plaintext passwords or MD5/SHA-1 hashes.
- Use Joi to enforce password complexity before hashing.
- Implement secure password reset via a time-limited, single-use token delivered by email.

### Account states

- `isActive: false` — account is deactivated. All requests are rejected with 403 regardless of session validity.
- `isVerified: false` — account has not completed email verification where required.
- Deactivating a user must revoke all their active sessions immediately.

---

## 13. Google OAuth Integration

```
Backend env vars required:
  GOOGLE_CLIENT_ID
  GOOGLE_CLIENT_SECRET
  GOOGLE_CALLBACK_URL   (e.g. https://api.padp.example.com/api/v1/auth/google/callback)
```

- Use `passport-google-oauth20` or implement the OAuth flow manually with the Google Auth Library.
- The Google Client ID and Secret live in backend environment variables only. They are never sent to or stored on the frontend.
- Validate the `state` parameter in the OAuth callback to prevent CSRF attacks.
- After successful authentication, only the session cookie is sent to the frontend. The Google access token and profile are never forwarded to the client.
- If a user's email already exists in the database under a different auth provider, link accounts only after explicit user confirmation. Do not silently merge accounts.

---

## 14. Secure Session and Cookie Management

### Cookie configuration

```typescript
const cookieOptions = {
  httpOnly: true,            // JavaScript cannot access this cookie
  secure: process.env.NODE_ENV === 'production',  // HTTPS only in production
  sameSite: 'lax' as const,  // CSRF protection; use 'none' only if cross-site cookies are required (then also set Secure)
  maxAge: 24 * 60 * 60 * 1000,  // 24 hours in milliseconds
  path: '/',
  domain: process.env.COOKIE_DOMAIN,  // Set via environment variable in production
};
```

- Never store authentication tokens in `localStorage` or `sessionStorage`.
- Never include sensitive session data in the cookie itself. The cookie contains only an opaque session identifier.
- Session data lives in the `sessions` table in PostgreSQL.
- Use `express-session` with a custom PostgreSQL store (`connect-pg-simple`) or implement custom session middleware backed by Prisma.

### Session store

```typescript
// Session record in PostgreSQL
{
  id: uuid,
  userId: uuid,
  sessionToken: string (cryptographically random, 64 bytes, hex-encoded),
  ipAddress: string,
  userAgent: string,
  expiresAt: DateTime,
  createdAt: DateTime,
  revokedAt: DateTime | null
}
```

---

## 15. Role-Based Access Control

### RBAC principles

- All authorisation decisions are made on the backend. The frontend never makes security decisions.
- Each route specifies which roles may access it.
- Each service method enforces that the requesting user may only act on records within their geographical scope.
- Roles are stored in the `users` table and validated on every request via the session.

### Role hierarchy (working design — **[REQUIRES PADP VALIDATION]**)

| Role | Scope |
|---|---|
| `ADMIN` | Full system access. User management, configuration, all records. |
| `PROGRAMME_MANAGER` | Institution-wide dashboards, reports and cross-department records. |
| `DEPARTMENT_HEAD` | Department-scoped records and reports. |
| `ZONAL_PROGRAMME_MANAGER` | Assigned-zone supervision (ZEO + ZPO records, zone dashboard). |
| `ZEO` | Zonal extension operations within assigned zone. |
| `ZPO` | Zonal programme operations within assigned zone. |
| `AEO` | Assigned extension and farmer records. |
| `SMS` | Technical advisory content, assigned farmer records. |
| `BES` | Block-level supervision, assigned block records. |
| `BEA` | Block extension, assigned block and cell farmer records. |
| `VEA` | Cell/village-level farmer records and visits. |
| `INPUT_OFFICER` | Inventory management, applications, allocations, collections. |
| `REGISTRATION_OFFICER` | Farmer registration and verification. |
| `MONITORING_OFFICER` | Read-only report access within assigned scope. |
| `CUSTOMER_CARE` | Support ticket management. |
| `FARMER` | Own profile, own applications, published information only. |

### Authorisation middleware

```typescript
// src/middleware/authorize.ts
export const authorize = (allowedRoles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
      return;
    }
    next();
  };
};
```

---

## 16. Geographical Permissions

Field officers have geographical access restrictions. The service layer must enforce these on every query.

### Enforcement pattern

```typescript
// Service layer: scope query to the user's assigned geography
async function getFarmersInScope(requestingUser: AuthenticatedUser) {
  const assignment = await prisma.staffAssignment.findFirst({
    where: { userId: requestingUser.id, isActive: true },
  });

  // Build the scope filter based on role and assignment
  const scopeFilter = buildGeographicalFilter(requestingUser.role, assignment);
  
  return prisma.farmer.findMany({
    where: { ...scopeFilter, deletedAt: null },
  });
}
```

### Rules

- `PROGRAMME_MANAGER` and `ADMIN` see all records.
- `ZONAL_PROGRAMME_MANAGER`, `ZEO`, `ZPO` see records in their assigned zone.
- `BES`, `BEA` see records in their assigned block.
- `VEA` sees records in their assigned cell.
- `AEO`, `SMS` see records for their assigned farmers only.
- `FARMER` sees only their own profile.
- Attempting to access a record outside scope must return 403, not 404 (do not reveal the existence of records outside scope).

---

## 17. Organisational Management

**[All titles, department names and reporting lines require PADP validation before production deployment.]**

### Headquarters structure

The working design identifies these headquarters units under the Programme Manager:
- Director, Extension
- Divisional Technical Services
- Agricultural Engineering (A&E)
- Research and Development (R&D)
- Finance
- Environmental Services
- Administration

Departments are configurable. The system must not hard-code department names. Store them in the `departments` table.

### Field hierarchy

Zone → Block → Cell → Village/Community → Farmer Group → Individual Farmer

This hierarchy is the operational geography. Every farmer record must be linked to a cell. Cells belong to blocks. Blocks belong to zones. Orphaned records (farmer without a valid cell, cell without a valid block) must not be allowed by the database constraints.

### Staff assignment rules

- A user may have one active staff assignment at a time.
- Ending an assignment sets `endedAt` and `isActive = false`. A new assignment can then be created.
- Historical assignments are retained for audit purposes.
- Staff assignment changes must be logged in `audit_logs`.

### Abbreviations in use **[confirm with PADP]**

| Abbrev | Full form (working) |
|---|---|
| PM | Programme Manager |
| ZPM | Zonal Programme Manager |
| ZEO | Zonal Extension Officer |
| ZPO | Zonal Programme Officer |
| AEO | Agricultural Extension Officer |
| SMS | Subject Matter Specialist |
| BES | Block Extension Supervisor |
| BEA | Block Extension Agent |
| VEA | Village Extension Agent |
| WIA | Women in Agriculture |
| FNT, MTP, SPAT | **[Full forms not confirmed — do not add to system until PADP confirms]** |

---

## 18. Farmer Registry

### Farmer code generation

Every farmer receives a unique system-generated farmer code on registration. Suggested format: `PADP-<ZONE_CODE>-<SEQUENTIAL_NUMBER>` padded to 6 digits (e.g., `PADP-NZ1-000142`). The exact format must be agreed with PADP.

The farmer code must be:
- Unique across the entire platform.
- Generated and assigned by the backend only. Never set by the frontend.
- Immutable after assignment.
- Indexed in the database.

### Duplicate detection

Before creating a new farmer record, check for potential duplicates using:
- Exact match on national ID number (if provided).
- Fuzzy match on first name + last name + phone number combination.
- If a potential duplicate is detected, return a warning to the registering officer rather than auto-rejecting. The officer decides whether to proceed.

### Verification workflow

1. Farmer submits registration (status: `PENDING`).
2. Authorised officer reviews the farmer record.
3. Officer sets status to `VERIFIED` or `REJECTED`.
4. If rejected, a reason must be recorded.
5. Verification action is logged in `audit_logs`.
6. Farmer receives a notification of verification decision.

### Farm data

Each farmer can have one or more farm records. Each farm must be linked to a cell. Farm records track land size, crops grown, ownership type and optional GPS coordinates.

---

## 19. Extension Services

### Officer assignments

An extension officer (AEO, BEA, VEA) is assigned to specific cells or blocks through the `extension_officer_assignments` table. The assignment determines which farmer records they can access.

### Visit recording

- An officer may record a visit only for farmers within their assigned scope.
- Each visit record captures: farmer, officer, date, type, purpose, observations and GPS (optional).
- Visits require at least one recommendation or observation to be considered complete.
- Follow-up tasks are tracked in the `follow_ups` table with due dates and completion status.

### Advisory content

- Advisories are written by authorised staff (AEO, SMS, Department Head, Admin).
- Published advisories are visible to farmers within the targeted zone scope.
- Advisory status workflow: DRAFT → PUBLISHED → ARCHIVED.
- Unpublished drafts are not visible to farmers.

### Farmer queries

- Farmers may submit queries through the in-app channel.
- Future phases: USSD-submitted queries.
- Queries are assigned to an officer for response.
- Query resolution must be recorded with notes.

---

## 20. Agricultural Input Management

### Input catalogue

The `agricultural_inputs` table is the master catalogue of all input types (fertilizers, seeds, pesticides, etc.). It is managed by authorised staff only.

### Programme-based distribution

Inputs are not distributed ad hoc. All distribution happens through a defined `input_programme` that:
- Specifies which input is being distributed.
- Specifies the total quantity available for the programme.
- Specifies the season and eligibility rules.
- Has a defined application window.
- Has a maximum quantity per farmer.

### Application workflow

1. Farmer applies for a programme while it is OPEN.
2. System generates a unique application reference.
3. Authorised officer reviews the application.
4. Officer approves or rejects with a recorded reason.
5. On approval, an allocation record is created.
6. Farmer collects the allocated input at a distribution point.
7. Officer records collection. Stock ledger updates.
8. Dashboard and reports reflect the updated stock.

### Critical inventory rules

**Do not use a manually editable `quantity_available` field as the sole inventory truth.**

The available balance for any input programme is calculated from the stock transaction ledger:

```
Available balance = SUM(RECEIPT transactions) - SUM(ALLOCATION transactions) - SUM(ADJUSTMENT_OUT transactions) + SUM(ADJUSTMENT_IN transactions) - SUM(TRANSFER_OUT transactions) + SUM(TRANSFER_IN transactions)
```

This calculation must run inside a database transaction when performing an allocation, to prevent race conditions.

---

## 21. Stock Ledger and Inventory Transactions

### Ledger design

The `stock_transactions` table is an append-only ledger. Every inventory movement — receipts, allocations, collections, adjustments, reversals, transfers — is a row in this table.

**Never update or delete a stock transaction row.**

Corrections are made by inserting a REVERSAL transaction (with appropriate notes and audit trail) that counteracts the error.

### Transaction types

| Type | Effect | Triggered by |
|---|---|---|
| `RECEIPT` | Stock in | Officer records a new delivery |
| `ALLOCATION` | Reserves stock | Input allocation is approved |
| `COLLECTION` | Confirms collection (links to allocation) | Officer records physical collection |
| `ADJUSTMENT_IN` | Manual stock increase | Authorised officer with reason |
| `ADJUSTMENT_OUT` | Manual stock decrease | Authorised officer with reason |
| `REVERSAL` | Cancels a previous transaction | Authorised officer to correct an error |
| `TRANSFER_IN` | Stock received from another store | Store transfer |
| `TRANSFER_OUT` | Stock sent to another store | Store transfer |

### Concurrency protection

Allocation must use a serialisable or repeatable-read transaction to prevent two simultaneous approvals from allocating the same stock:

```typescript
await prisma.$transaction(async (tx) => {
  // 1. Lock the programme row or use SELECT ... FOR UPDATE
  const programme = await tx.inputProgramme.findUnique({ where: { id: programmeId } });
  
  // 2. Calculate available balance from ledger
  const allocated = await tx.stockTransaction.aggregate({
    where: { storeId: programme.storeId, inputId: programme.inputId, transactionType: 'ALLOCATION' },
    _sum: { quantity: true },
  });
  
  const available = programme.totalQuantityAvailable - (allocated._sum.quantity ?? 0);
  
  if (requestedQuantity > available) {
    throw new Error('INSUFFICIENT_STOCK');
  }
  
  // 3. Create allocation record
  // 4. Create stock transaction record
  // 5. Update application status
}, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
```

### Duplicate collection prevention

The `input_collections` table has a unique constraint on `allocationId`. An allocation can produce at most one collection record. Attempting to record a second collection for the same allocation fails at the database constraint level.

---

## 22. Programme Management

Programmes represent PADP interventions with defined beneficiaries. They differ from input programmes (which are specifically for input distribution).

### Programme lifecycle

DRAFT → ACTIVE → COMPLETED / CANCELLED

- DRAFT: being configured. Not visible to farmers.
- ACTIVE: open for beneficiary enrolment.
- COMPLETED: all activities recorded.
- CANCELLED: programme abandoned; reason recorded.

### Beneficiary management

- Farmers are enrolled in programmes individually or in bulk (by farmer group or cell).
- Enrolment requires authorised staff action.
- Duplicate enrolment of the same farmer in the same programme is prevented by a unique constraint.
- Participation status is tracked per beneficiary.

---

## 23. Reporting and Analytics

### Reporting principles

- All reports are derived from actual database records. No hardcoded statistics.
- All reports respect the requesting user's role and geographical scope.
- A ZPM sees only their zone's data. The PM sees institution-wide data.
- Reports must display the date range, the applied filters and the data retrieval timestamp.
- Dashboard counts must link to the underlying record lists.

### Core reports

- **Farmer registry report:** counts and lists by zone, block, cell, verification status, gender, crop.
- **Extension service report:** visits, follow-up completion rates, queries by status, advisory views.
- **Inventory report:** current stock balances (from ledger), receipts, allocations, collections by input, programme, store, zone and date.
- **Programme report:** beneficiary counts, participation status, geographical distribution.
- **Input application report:** applications by status, processing times, approvals, rejections by zone.
- **Dashboard KPIs:** registered farmers, verified profiles, extension visits, follow-up completion %, input applications, allocations, collections, inventory variance.

### Export

- Reports can be exported as CSV for authorised roles.
- Export respects the same RBAC and geographical scoping as the in-app view.
- PDF export is a future phase enhancement.

---

## 24. Notifications

### In-app notifications

All in-app notifications are stored in the `notifications` table with `userId`, type, body and read status.

The frontend polls or uses a WebSocket connection to receive new notifications. Use polling for MVP; consider WebSockets or Server-Sent Events in a future phase.

### Notification triggers

| Event | Recipients |
|---|---|
| Input application submitted | Assigned input officer |
| Application approved | Farmer (if they have an account) |
| Application rejected | Farmer (if they have an account) |
| Input allocated | Farmer |
| Input collected (confirmed) | Farmer and store officer |
| Extension visit scheduled | Farmer |
| Follow-up due | Assigned officer |
| Advisory published | Farmers in the targeted zone |
| Support ticket created | Assigned customer care officer |
| Support ticket updated | Farmer who submitted |
| Account deactivated | User |

Email notifications are sent in parallel via Brevo. Email failures must not break the in-app notification or the core workflow.

### Notification preferences

Future phase: users can opt out of specific email notification types. In-app notifications cannot be opted out of.

---

## 25. Brevo Email Integration

### Configuration

```
Backend env vars:
  BREVO_API_KEY
  BREVO_SENDER_EMAIL
  BREVO_SENDER_NAME
  BREVO_REPLY_TO_EMAIL
```

### Email service architecture

Create a centralised `email.service.ts` in the notifications module. All email sending goes through this service. No other module directly calls the Brevo API.

```typescript
// src/modules/notifications/email.service.ts
interface EmailOptions {
  to: { email: string; name?: string };
  templateId?: number;           // Brevo template ID
  subject?: string;              // For non-template emails
  htmlContent?: string;          // For non-template emails
  params?: Record<string, unknown>;  // Template variables
}

async function sendEmail(options: EmailOptions): Promise<void> { ... }
```

### Required email types

| Email | Trigger |
|---|---|
| Email verification | Registration (if applicable) |
| Welcome / account created | First login |
| Account security notification | Login from new device or location |
| Farmer registration confirmation | Farmer profile created |
| Farmer verification approved | Officer approves farmer |
| Farmer verification rejected | Officer rejects farmer |
| Application received | Farmer submits input application |
| Application approved | Application status changes to APPROVED |
| Application rejected | Application status changes to REJECTED |
| Input allocated | Allocation recorded |
| Input collection confirmed | Collection recorded |
| Extension follow-up reminder | Follow-up approaching due date |
| Programme announcement | Programme published to zone |
| Support ticket created | Ticket submitted |
| Support ticket updated | Officer responds to ticket |
| Support ticket resolved | Ticket closed |
| Administrative notification | Admin-triggered institutional emails |

### Engineering requirements

- Use Brevo API v3 (`@getbrevo/brevo` or native `axios` calls to the Brevo API).
- Use Brevo email templates for all standard notifications. Store template IDs in environment variables or configuration.
- Support dynamic template parameters.
- Handle API failures: catch errors, log them to `email_delivery_logs`, and do not let email failures propagate to the calling workflow.
- Implement exponential backoff retry for transient failures (up to 3 retries).
- Use idempotency checks: before sending a notification email, check `email_delivery_logs` for a recent successful delivery for the same event and recipient (prevent duplicate sends).
- Never include sensitive personal data (national IDs, full farm details, GPS coordinates) in email content.
- Use verified sender domain in Brevo configuration.
- Keep all Brevo credentials in backend environment variables.

---

## 26. Cloudinary Integration

### Configuration

```
Backend env vars:
  CLOUDINARY_CLOUD_NAME
  CLOUDINARY_API_KEY
  CLOUDINARY_API_SECRET
```

### Responsibilities

Cloudinary stores all platform media. The database stores the Cloudinary public ID and URL. Never store image binaries in PostgreSQL.

| Asset type | Storage location |
|---|---|
| Farmer profile photos | `padp-digital/farmers/{farmerId}/` |
| Staff profile photos | `padp-digital/staff/{userId}/` |
| Agricultural input images | `padp-digital/inputs/{inputId}/` |
| Programme images | `padp-digital/programmes/{programmeId}/` |
| Announcement images | `padp-digital/announcements/{announcementId}/` |
| Farmer signature (collection) | `padp-digital/signatures/{collectionId}/` |

### Upload validation (all uploads)

- Allowed formats: `jpg`, `jpeg`, `png`, `webp`.
- Maximum file size: 5 MB.
- Validate file type by MIME type, not just file extension.
- Use Cloudinary's server-side upload from the backend only. The frontend never calls Cloudinary directly.
- Apply Cloudinary transformations on upload: resize profile photos to max 400×400, optimise quality.
- Store `public_id`, `secure_url` and `width`/`height` in the database record.

### Media service

```typescript
// src/modules/media/media.service.ts
async function uploadImage(buffer: Buffer, folder: string, publicId?: string): Promise<CloudinaryUploadResult>
async function deleteImage(publicId: string): Promise<void>
async function replaceImage(oldPublicId: string, buffer: Buffer, folder: string): Promise<CloudinaryUploadResult>
```

---

## 27. Google Gemini Integration

### Configuration

```
Backend env vars:
  GEMINI_API_KEY
  GEMINI_MODEL  (e.g., "gemini-1.5-flash")
```

The Gemini API key must never reach the frontend. All Gemini API calls are made from the backend.

### Multilingual support

Gemini provides language translation and multilingual assistance for platform content. It is not used to generate or modify official PADP policies, records or institutional information.

#### Use cases

| Use case | Description |
|---|---|
| Advisory translation | Translate published advisory content into a farmer's preferred language |
| UI content translation | Translate approved platform messages (not database records) |
| Language detection | Detect the language of a farmer query |
| Farmer query assistance | Provide AI-drafted preliminary responses to common farming questions |

#### Multilingual rules

- Official information (farmer records, application statuses, decisions) must come from the database, not from AI-generated text.
- AI translations of official content must be clearly labelled as AI translations.
- Translation results must be validated for completeness before display.
- Sensitive records (national IDs, personal contact details) must never be sent to the Gemini API.
- All Gemini requests include a system prompt that restricts responses to agricultural and PADP-relevant topics.

### Prompt safety

- Apply safety settings to block harmful content categories.
- Validate all prompt inputs through Joi before sending to Gemini.
- Sanitise all inputs to remove PII before including in prompts.
- Handle Gemini API errors gracefully: return a fallback response rather than exposing the API error to the user.

### Cost and usage control

- Apply request-level rate limiting per user for all Gemini-backed endpoints.
- Log all Gemini API calls with token usage counts for cost monitoring.
- Set a maximum input token length per request.
- In production, monitor monthly usage against the API quota.

---

## 28. AI-Assisted Search

### Architecture

AI-assisted search allows authorised users to search across platform records using natural language queries. The backend receives the search query, determines the user's access scope via RBAC, queries the database with scoped filters, and optionally uses Gemini to rank, explain or expand results.

### RBAC enforcement

Search must enforce the same RBAC and geographical scoping rules as all other endpoints. AI must never expand a search query in a way that bypasses access controls.

### Searchable entities (by role)

| Entity | Searchable by |
|---|---|
| Farmer profiles | Officers within scope, Admin, PM |
| Extension officers | Staff in relevant scope |
| Geographical information | All authenticated users (public zone/block names) |
| Programmes | All authenticated users |
| Agricultural inputs catalogue | All authenticated users |
| Advisories | All authenticated users |
| Support tickets | Assigned officer, Admin |

### Search flow

1. Receive search query and authenticate user.
2. Build a database query scoped to the user's geographical access.
3. Execute the database query with text search (PostgreSQL `ILIKE` or full-text search with `tsvector`).
4. Optionally pass the results summary to Gemini for ranking or explanation.
5. Return structured search results respecting the access scope.

---

## 29. USSD Architecture

**USSD is a P2 (future phase) feature.** The USSD provider has not yet been selected. This section documents the target architecture for planning purposes.

### Planned capabilities

- Farmer information access (own record summary).
- Assisted farmer registration requests (creates a PENDING farmer record for officer review).
- Extension officer contact information lookup.
- Approved geographical information.
- Support ticket submission.
- Basic customer care access.

### Architecture notes

- USSD requests are received by the backend from the USSD gateway as HTTP callbacks.
- The backend manages USSD session state.
- USSD menus must be short (160 characters maximum per screen), numbered and paginated.
- USSD-submitted registration requests are flagged as `USSD_ASSISTED` and remain PENDING until an officer verifies them.
- USSD sessions must not expose sensitive personal data beyond what the requesting farmer is entitled to see.
- Authentication over USSD will use the farmer's registered phone number for identity, with no password. This is a low-assurance channel limited to basic information access.
- Provider selection, gateway integration and consent procedures are required before this feature can be implemented.

---

## 30. Farmer Customer Care

### Ticket lifecycle

OPEN → ASSIGNED → IN_PROGRESS → (ESCALATED →) RESOLVED → CLOSED

### Submission channels

- In-app (farmer submits via platform).
- USSD (future phase).
- Phone / in-person (officer creates ticket on farmer's behalf).

### Assignment

- Tickets are assigned to customer care officers.
- Unassigned tickets must generate a notification to the customer care team.
- Escalation moves the ticket to a supervisor, with an escalation reason recorded.

### Response rules

- Officer responses are recorded in `ticket_responses`.
- Farmers receive email/in-app notification on each response.
- Internal notes are visible to staff only, not to the farmer.
- Resolution requires a resolution summary.
- Closed tickets are retained for audit purposes. They cannot be deleted.

---

## 31. API Design Standards

### RESTful conventions

- Use nouns for resources, not verbs: `/api/v1/farmers`, not `/api/v1/getFarmers`.
- Use HTTP methods correctly: GET (read), POST (create), PUT (full replace), PATCH (partial update), DELETE (soft delete).
- Resource identifiers in URLs use UUIDs: `/api/v1/farmers/:farmerId`.
- Nested resources only one level deep: `/api/v1/farmers/:farmerId/farms`. Deeper nesting becomes a query parameter.
- Use query parameters for filtering, sorting and pagination: `?zoneId=...&status=VERIFIED&page=1&pageSize=20`.

### Status codes

| Scenario | Code |
|---|---|
| Success (read/update) | 200 |
| Created | 201 |
| No content (delete) | 204 |
| Validation error | 400 |
| Unauthenticated | 401 |
| Forbidden (authenticated but no permission) | 403 |
| Not found | 404 |
| Conflict (duplicate) | 409 |
| Rate limited | 429 |
| Server error | 500 |

### Pagination

All list endpoints are paginated. Use offset-based pagination for MVP:

```
GET /api/v1/farmers?page=1&pageSize=20&zoneId=...
Response meta: { total, page, pageSize, totalPages }
```

Maximum `pageSize` is 100. Default is 20.

### Health check endpoint

```
GET /api/v1/health
Response: { status: "ok", timestamp, version, database: "connected" | "error" }
```

This endpoint is unauthenticated and used by Render for health checks.

---

## 32. Error Handling

### Global error handler

A single Express error handler at the end of the middleware chain catches all unhandled errors:

```typescript
// src/middleware/errorHandler.ts
export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction): void => {
  // Log the full error server-side
  logger.error({ err, path: req.path, method: req.method, userId: req.user?.id });

  // Handle known error types
  if (err instanceof ValidationError) {
    res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: err.message } });
    return;
  }
  if (err instanceof NotFoundError) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: err.message } });
    return;
  }
  // ... other known error types

  // Generic 500 for unexpected errors — never expose internals
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
  });
};
```

### Custom error classes

Define custom error classes in `src/shared/utils/errors.ts`:
- `ValidationError` (400)
- `AuthenticationError` (401)
- `AuthorizationError` (403)
- `NotFoundError` (404)
- `ConflictError` (409)
- `InsufficientStockError` (409)
- `BusinessRuleError` (422)

Throw these from services. The global handler maps them to response codes.

### Prisma error handling

Catch `PrismaClientKnownRequestError` to handle constraint violations gracefully:
- `P2002` (unique constraint): return 409 Conflict with a user-friendly message.
- `P2025` (record not found): return 404 Not Found.
- `P2003` (foreign key constraint): return 400 Bad Request.

---

## 33. Logging and Monitoring

### Logging library

Use `pino` (fast, structured JSON logging) or `winston`. Use structured logging (key-value pairs) rather than string concatenation.

### Log levels

- `info`: request received, action completed, authentication events.
- `warn`: rate limit approached, slow query, recoverable errors.
- `error`: unhandled exceptions, Prisma errors, Brevo failures, Cloudinary failures.
- `debug`: detailed query parameters and intermediate values (development only).

### What to log

- Every incoming request: method, path, IP, response status, duration.
- Every authentication event: login, logout, failed login, session revocation.
- Every sensitive data change: farmer record creation/modification, application decisions, stock adjustments.
- Every external API call result: Gemini, Brevo, Cloudinary (log outcome and duration, never the full payload).
- All errors with stack traces.

### What never to log

- Passwords or authentication tokens.
- Full personal data (names, phone numbers, national IDs) in production logs.
- Gemini prompt content that includes PII.
- Full request bodies for endpoints that handle sensitive data.

### Monitoring on Render

- Use Render's native log streaming to view production logs.
- Set up health check monitoring via the `/api/v1/health` endpoint.
- Alert on repeated 5xx responses.
- For a future phase, integrate with an external error monitoring service (Sentry or Render's monitoring integrations).

---

## 34. Security Requirements

### Transport security

- All production traffic uses HTTPS. Render provides this by default.
- HSTS must be set via Helmet.
- Never allow HTTP in production.

### Input security

- All incoming data is validated by Joi before any processing.
- SQL injection is prevented by exclusive use of Prisma's parameterised queries. Never construct raw SQL from user input.
- XSS is prevented by not rendering user input as HTML on the backend. The frontend must escape output.
- Apply `helmet()` for security headers: CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy.

### Rate limiting

- Apply a global rate limit per IP: 100 requests per 15 minutes.
- Apply stricter limits on authentication endpoints: 10 attempts per 15 minutes.
- Apply limits on Gemini-backed endpoints to control API costs: 20 requests per user per minute.

### Secret management

- All credentials live in environment variables.
- Use `.env.example` to document required variables without values.
- Never commit `.env` files.
- Rotate credentials if they are accidentally exposed.
- In production, secrets are set through the Render dashboard environment configuration.

### Session security

- Session tokens are cryptographically random (64 bytes, hex-encoded).
- Session tokens are stored hashed in the database (bcrypt or SHA-256).
- Short-lived sessions with automatic expiry.
- Session revocation on logout and account deactivation.

### Audit logging

Audit-log every:
- User login and logout.
- Role assignment or change.
- Account activation and deactivation.
- Farmer record creation and updates.
- Input application decision (approval/rejection).
- Stock adjustment (manual).
- Collection record creation.
- Staff assignment changes.

Audit logs are append-only. Never delete audit log records.

---

## 35. Data Protection Requirements

The platform handles personal data about farmers — including names, contact details, farm location, household information and programme benefit records. The following requirements apply.

### Nigeria Data Protection Act 2023

> **[REQUIRES INSTITUTIONAL GUIDANCE]** The implementation team must assess PADP's obligations under the Nigeria Data Protection Act 2023 (NDPA) and obtain appropriate legal and institutional guidance before handling real farmer data. The following are general engineering best practices, not a legal compliance determination.

### Principles

- **Data minimisation.** Collect only the data necessary for the stated purpose. Do not add personal data fields "for potential future use" without a clear operational need.
- **Purpose limitation.** Use farmer data only for the platform's agricultural development purposes. Do not share or expose it for unrelated purposes.
- **Role-restricted access.** Only authorised staff with a legitimate operational need may access farmer personal data. This is enforced through RBAC and geographical scoping.
- **Secure transmission.** All data in transit uses HTTPS/TLS.
- **Secure storage.** Sensitive fields (passwords) are hashed. The database connection requires SSL. Access to Aiven PostgreSQL requires approved credentials.
- **Data correction.** Officers must be able to correct inaccurate farmer records with an audit trail.
- **Data retention.** Define retention periods for different data categories. Implement soft-delete for records that must be retained for audit purposes but no longer actively used.
- **Incident response.** Document a procedure for responding to data breaches or unauthorised access events.
- **Consent.** Document what consents are obtained from farmers during registration for data collection and communication.

---

## 36. Automated Testing

### Testing stack

- **Unit tests:** Jest with `ts-jest`.
- **Integration tests:** Jest with Supertest for API endpoint testing against a test database.
- **Database tests:** Prisma against a dedicated test PostgreSQL instance (or Docker Compose for local CI).

### Test organisation

```
tests/
├── unit/
│   ├── farmers/farmerCode.test.ts
│   ├── inputs/inventory.test.ts
│   └── auth/session.test.ts
├── integration/
│   ├── auth/auth.routes.test.ts
│   ├── farmers/farmers.routes.test.ts
│   ├── inputs/applications.routes.test.ts
│   └── ...
└── helpers/
    ├── testDb.ts       # Test database setup and teardown
    └── factories.ts    # Test data factories (do not use real PADP data)
```

### Test coverage requirements

Every implemented feature must have tests before it is considered complete.

Minimum test coverage: 80% line coverage for service files.

### Critical test cases (must pass before any release)

1. **Authentication:** valid user can log in; invalid credentials are rejected; session cookie is set; logout invalidates session.
2. **Role isolation:** a farmer cannot access officer routes; an officer cannot access records outside their geographical scope; a ZPM cannot access another zone's records.
3. **Farmer registration:** required fields are validated; duplicate phone/national ID generates a warning; unique farmer code is assigned; cell link is valid.
4. **Geographical hierarchy:** creating a cell with an invalid blockId is rejected; creating a block with an invalid zoneId is rejected.
5. **Input application:** an application to a closed programme is rejected; a second application from the same farmer for the same programme is rejected if business rules prohibit it.
6. **Stock control:** approval/allocation cannot exceed available stock; concurrent allocation attempts do not oversell; collection cannot be recorded twice for the same allocation.
7. **Dashboard accuracy:** dashboard totals match the count of underlying records.
8. **Report scoping:** a ZPM's report returns only their zone's data; a PM's report returns institution-wide data.
9. **Email failures:** a Brevo API failure does not break the core workflow (application approval succeeds even if the email fails to send).
10. **Session expiry:** an expired session is rejected; a revoked session is rejected.

---

## 37. Performance Optimisation

### Database performance

- Index all foreign keys and commonly filtered columns.
- Use `EXPLAIN ANALYZE` during development for queries on large tables.
- Avoid N+1 queries: use Prisma `include` for related data needed in a single response rather than querying per record.
- For heavy aggregation queries (stock balance calculations, dashboard counts), consider materialised views or pre-computed summary records updated via triggers or background jobs in a future phase.
- Dashboard count queries should run in under 500 ms on expected MVP data volumes.

### API performance

- Apply response compression (`compression` middleware).
- Keep JSON responses lean: select only necessary fields.
- Paginate all list endpoints.
- For public information (advisories, input catalogue), consider short-lived in-memory caching (5–10 minutes) using `node-cache` or similar.

### Cloudinary performance

- Use Cloudinary's automatic format selection (`f_auto`) and quality optimisation (`q_auto`) on image delivery URLs.
- Use responsive image transformations to avoid serving oversized images to mobile devices.

---

## 38. Aiven PostgreSQL Configuration

### Connection

```
DATABASE_URL="postgresql://<user>:<password>@<host>:<port>/<database>?sslmode=require"
```

The `?sslmode=require` parameter is mandatory for Aiven connections.

### Connection pooling

Configure Prisma's connection pool via the `DATABASE_URL` query parameters:

```
?sslmode=require&connection_limit=10&pool_timeout=30
```

For production on Render's free or starter tier, keep `connection_limit` conservative (5–10) to stay within Aiven's connection limits.

### Backups

- Aiven provides automated daily backups.
- Retain backups for at least 7 days (configure in Aiven dashboard).
- Before any destructive migration or data operation, verify a recent backup exists.
- Document the restore procedure in the project README.

### Production security

- Create a dedicated database user for the application with the minimum required permissions (`SELECT`, `INSERT`, `UPDATE`, `DELETE` on application tables; no `DROP` or schema modification).
- Do not use the Aiven `avnadmin` superuser as the application database user.
- Restrict allowed IP addresses in Aiven's connection security settings to Render's outbound IP ranges.

---

## 39. Render Deployment

### Configuration

| Setting | Value |
|---|---|
| Service type | Web Service |
| Environment | Node |
| Build command | `npm ci && npx prisma generate && npm run build` |
| Start command | `node dist/server.js` |
| Health check path | `/api/v1/health` |
| Auto-deploy | On push to `main` branch |

### Environment variables

Set all environment variables in the Render dashboard. Never commit secrets to the repository.

### Migration deployment

Run database migrations as a **pre-deploy step**:

```
Release command: npx prisma migrate deploy
```

This runs before the new server instance starts, ensuring the schema is up to date before the application serves traffic.

### Graceful shutdown

```typescript
// src/server.ts
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('Server closed. Database disconnected.');
    process.exit(0);
  });
});
```

### Production readiness checklist

Before going live:
- [ ] All environment variables set in Render dashboard
- [ ] `DATABASE_URL` includes `sslmode=require`
- [ ] HTTPS is configured (Render provides this by default)
- [ ] Health check endpoint returns 200
- [ ] Database migrations have been applied
- [ ] No seed data with real personal information is in production
- [ ] `NODE_ENV=production` is set
- [ ] Cookie `Secure` flag is active (requires `NODE_ENV=production`)
- [ ] CORS is restricted to the production frontend domain
- [ ] Rate limiting is active
- [ ] Error monitoring is configured
- [ ] Brevo sender domain is verified
- [ ] Cloudinary upload presets are configured

---

## 40. Environment Variable Management

### Required variables

```bash
# Application
NODE_ENV=development|production
PORT=3001
APP_URL=https://api.padp.example.com
FRONTEND_URL=https://padp.example.com

# Database
DATABASE_URL=postgresql://...?sslmode=require

# Session
SESSION_SECRET=<cryptographically-random-64-char-string>
COOKIE_DOMAIN=.padp.example.com

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=

# Cloudinary
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Brevo
BREVO_API_KEY=
BREVO_SENDER_EMAIL=
BREVO_SENDER_NAME=PADP Digital
BREVO_REPLY_TO_EMAIL=

# Gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-1.5-flash

# Feature flags (optional)
ENABLE_USSD=false
ENABLE_AI_SEARCH=true
```

### Rules

- All variables are documented in `.env.example` with descriptions but no real values.
- `.env` files are listed in `.gitignore` and never committed.
- In development, variables are loaded from `.env` via `dotenv`.
- In production, variables are set through the Render dashboard.
- Validate required environment variables at startup and throw an error if any are missing.

---

## 41. MVP Acceptance Criteria

The following criteria must all pass before the MVP is considered complete.

### Authentication and security

- [ ] A user can sign in with Google OAuth.
- [ ] An authenticated session is established with an HTTP-only cookie.
- [ ] A user can log out; the session is immediately invalidated.
- [ ] An unauthenticated request to any protected endpoint returns 401.
- [ ] A farmer cannot access officer routes.
- [ ] An officer cannot access records outside their geographical scope.
- [ ] An admin can deactivate a user; the user's session is revoked.

### Organisational structure

- [ ] An admin can create zones, blocks, cells and villages.
- [ ] A cell cannot be created without a valid block. A block cannot be created without a valid zone.
- [ ] Departments can be created and viewed.
- [ ] Staff can be assigned to departments, zones, blocks and cells.

### Farmer registry

- [ ] An authorised officer can register a farmer.
- [ ] A unique farmer code is generated for every farmer.
- [ ] Required fields are validated; a registration with missing required fields is rejected.
- [ ] A duplicate warning is raised when registration data matches an existing farmer.
- [ ] An officer can search for farmers by name, phone number and farmer code.
- [ ] An officer can verify or reject a farmer record.

### Extension services

- [ ] An extension officer can record a field visit for a farmer within their scope.
- [ ] A visit record includes the farmer, officer, date, type and observations.
- [ ] A follow-up task can be created for a visit.
- [ ] An authorised officer can publish an advisory.

### Input management

- [ ] An input officer can record a stock receipt.
- [ ] The stock ledger is updated with a RECEIPT transaction.
- [ ] A farmer can apply for an open input programme.
- [ ] An authorised officer can approve or reject an application.
- [ ] An approval creates an allocation record and an ALLOCATION stock transaction.
- [ ] An officer can record input collection.
- [ ] A second collection attempt for the same allocation is rejected.
- [ ] The dashboard stock balance reflects the recorded transactions.
- [ ] Approving beyond available stock is rejected.

### Dashboards and reports

- [ ] The PM dashboard shows institution-wide counts from database records.
- [ ] A ZPM dashboard shows only the assigned zone's counts.
- [ ] Dashboard counts link to the underlying record lists.
- [ ] A filtered farmer report can be exported as CSV.

### Notifications and email

- [ ] An in-app notification is created when an application is approved or rejected.
- [ ] An email notification is sent via Brevo when an application is approved or rejected.
- [ ] An email delivery failure does not break the application approval workflow.

---

## 42. Phase-by-Phase Development Roadmap

### Backend development phases

---

#### Phase B1 — Foundation (P0)

**Objective:** Establish the backend project structure, database connection, authentication and organisation management.

**Scope:**
- Project initialisation: TypeScript, Express, Prisma, Joi, ESLint, Prettier, Jest.
- Prisma schema: `users`, `sessions`, `departments`, `zones`, `blocks`, `cells`, `villages`, `staff_assignments`, `audit_logs`.
- Database migrations for the above models.
- Google OAuth authentication flow.
- Session management (HTTP-only cookie, PostgreSQL-backed session store).
- Login and logout endpoints.
- Authentication and authorisation middleware.
- Role-based access control scaffolding.
- Organisation management endpoints: CRUD for departments, zones, blocks, cells, villages.
- Staff assignment endpoints.
- Health check endpoint.
- Request logging, error handling middleware.
- Rate limiting.
- Seed data: demo admin user, 1 zone, 1 block, 1 cell, 1 village.

**Security considerations:** HTTPS, cookie security, CSRF protection in OAuth callback, input validation on all endpoints.

**Dependencies:** Aiven PostgreSQL, Google OAuth credentials, Render (for initial deployment test).

**Testing requirements:** Authentication tests, role isolation tests, geographical hierarchy validation tests.

**Acceptance criteria:** All P0 auth and organisation test cases pass.

---

#### Phase B2 — Farmer Registry (P0)

**Objective:** Implement farmer registration, verification and search.

**Scope:**
- Prisma schema: `farmers`, `farms`, `farmer_groups`, `farmer_group_members`.
- Migrations.
- Farmer registration endpoint with Joi validation.
- Unique farmer code generation.
- Duplicate detection logic.
- Farmer verification workflow.
- Farm record CRUD.
- Farmer group management.
- Farmer search and filtering.
- Geographical scoping on all farmer queries.
- Profile photo upload via Cloudinary.

**Testing requirements:** Duplicate detection, farmer code uniqueness, geographical scoping, photo upload validation.

---

#### Phase B3 — Extension Services (P0)

**Objective:** Implement extension visit recording, follow-ups, farmer queries and advisory publishing.

**Scope:**
- Prisma schema: `extension_officer_assignments`, `extension_visits`, `visit_recommendations`, `follow_ups`, `farmer_queries`, `advisories`.
- Migrations.
- Officer assignment management.
- Visit recording with geographical scope enforcement.
- Follow-up tracking.
- Farmer query management.
- Advisory CRUD with status workflow.

**Testing requirements:** Scope enforcement on visits, follow-up status transitions, advisory publication.

---

#### Phase B4 — Agricultural Input Management (P0)

**Objective:** Implement the full input distribution workflow with a correct stock ledger.

**Scope:**
- Prisma schema: `agricultural_inputs`, `stores`, `stock_transactions`, `input_programmes`, `input_applications`, `input_allocations`, `input_collections`.
- Migrations.
- Input catalogue management.
- Store management.
- Stock receipt recording.
- Input programme management.
- Farmer application submission and validation.
- Application review (approve/reject).
- Allocation recording with stock transaction (database transaction, concurrency-safe).
- Collection recording with duplicate prevention.
- Stock balance calculation from ledger.

**Testing requirements:** Concurrency tests, over-allocation prevention, duplicate collection prevention, ledger reconciliation.

---

#### Phase B5 — Notifications and Email (P0 / P1)

**Objective:** Implement in-app notifications and Brevo email integration.

**Scope:**
- Prisma schema: `notifications`, `email_delivery_logs`.
- Migrations.
- In-app notification creation service.
- Notification read/unread management endpoints.
- Brevo email service with template support.
- Email triggers for all P0 workflow events.
- Email failure handling and retry logic.

**Testing requirements:** Email failure isolation test, notification creation for all workflow events.

---

#### Phase B6 — Programme Management (P1)

**Objective:** Implement programme records and beneficiary management.

**Scope:**
- Prisma schema: `programmes`, `programme_beneficiaries`.
- Migrations.
- Programme CRUD with status workflow.
- Beneficiary enrolment and management.
- Programme report endpoints.

---

#### Phase B7 — Reporting and Dashboards (P0 / P1)

**Objective:** Implement dashboard endpoints and filtered report endpoints.

**Scope:**
- Dashboard summary endpoint for each role scope.
- Filtered report endpoints: farmers, extension visits, input distribution, programme participation.
- CSV export for authorised roles.
- Geographical and date range filtering.

**Testing requirements:** Report scoping tests, accuracy tests, export format tests.

---

#### Phase B8 — AI and Multilingual (P1 / P2)

**Objective:** Integrate Google Gemini for multilingual support and AI-assisted search.

**Scope:**
- Gemini API integration.
- Advisory translation endpoints.
- Language detection endpoint.
- AI-assisted search with RBAC-scoped database queries.
- Rate limiting and usage logging for Gemini calls.

---

#### Phase B9 — Customer Care (P1)

**Objective:** Implement the farmer support ticket system.

**Scope:**
- Prisma schema: `support_tickets`, `ticket_responses`.
- Migrations.
- Ticket creation, assignment, escalation and resolution.
- Internal notes vs. farmer-visible responses.
- Email notifications on ticket updates.

---

#### Phase B10 — USSD Integration (P2 — future)

**Objective:** Integrate USSD gateway for rural farmer access. Provider to be selected.

**Scope:**
- USSD gateway callback endpoint.
- USSD session management.
- USSD menu trees (registration, information access, queries).
- USSD-submitted registration review workflow.

**Prerequisites:** USSD provider selected, gateway credentials obtained, consent procedures documented.

---

## 43. Permanent Development Rules

**Read and follow these rules before beginning any implementation phase.**

1. Read the relevant sections of this `skills.md` before implementing anything.
2. Inspect the existing project structure and implemented modules before making changes. Understand what already exists.
3. Understand existing module integrations before adding new code.
4. Follow the architecture documented here. Do not introduce new patterns without discussion.
5. Implement only the requested phase and the integration work it requires. Do not implement unrequested features.
6. Do not rebuild working functionality. If existing code is correct, leave it.
7. Do not create duplicate models, endpoints, services or middleware.
8. Preserve existing functionality. New code must not break existing tests or workflows.
9. Use Joi for all incoming request validation. No business logic before validation passes.
10. Use Prisma for all database operations. No raw SQL except in migration files where Prisma's DSL is insufficient.
11. Use secure authentication and enforce authorisation on every protected endpoint and service method.
12. Write maintainable, production-quality TypeScript. No any casts. No commented-out code blocks left in committed files.
13. Add automated tests for every implemented feature before marking the phase complete.
14. Run the full test suite and fix any failures introduced by the phase's changes before reporting completion.
15. Document every new migration in `MIGRATIONS.md`.
16. Document every new environment variable in `.env.example`.
17. Document every changed file in the phase completion report.
18. Explain how to test new functionality (curl commands, test accounts, example requests).
19. Report any incomplete work honestly. Do not mark a feature complete if tests are failing or requirements are unmet.
20. **A feature is complete only after its implementation is verified by passing tests and manual review. Compiling without errors is not sufficient.**

---

*Document version: 1.0 | Prepared: December 2026 | PADP Digital — Research synthesis and proposed engineering specification. Not an official PADP publication.*
