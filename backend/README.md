# PADP Digital — Backend API

Backend service for the **Plateau Agricultural Development Programme (PADP) Digital** platform. Built with Node.js, Express.js and TypeScript, backed by PostgreSQL via Prisma ORM and hosted on Render with Aiven PostgreSQL.

> **Status:** Phase 14 integration hardening completed in codebase. Phases 1–13 modules are present; automated checks pass locally (typecheck, lint with warnings, tests, build, Prisma validation). Live external-service and production-database verification still require real credentials/environment.

---

## Technology stack

| Concern | Technology |
|---|---|
| Runtime | Node.js 20 LTS |
| Framework | Express.js 4 |
| Language | TypeScript 5 (strict mode) |
| Database | PostgreSQL (Aiven managed) |
| ORM | Prisma 5 |
| Validation | Joi 17 |
| Logging | Pino |
| Deployment | Render |

---

## Requirements

- Node.js ≥ 20.0.0
- npm ≥ 10.0.0
- A PostgreSQL database (Aiven or local)

---

## Installation

```bash
# 1. Clone the repository and navigate to the backend
cd PADP-Digital/backend

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Edit .env and fill in your values (see Environment variables section below)

# 4. Generate the Prisma client
npm run db:generate
```

---

## Environment variables

Copy `.env.example` to `.env` and fill in:

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development` / `production` / `test` |
| `PORT` | No | HTTP port (default: `3001`) |
| `API_PREFIX` | No | API prefix (default: `/api/v1`) |
| `APP_URL` | No | Backend public URL |
| `FRONTEND_URL` | No | Frontend URL (used for CORS) |
| `DATABASE_URL` | **Yes** | Full PostgreSQL connection string |
| `SESSION_SECRET` | Phase 2 | 64-char random string for session signing |
| `GOOGLE_CLIENT_ID` | Phase 2 | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Phase 2 | Google OAuth client secret |
| `CLOUDINARY_CLOUD_NAME` | Future | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Future | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Future | Cloudinary API secret |
| `BREVO_API_KEY` | Future | Brevo transactional email API key |
| `BREVO_SENDER_EMAIL` | Future | Verified Brevo sender email address |
| `GEMINI_API_KEY` | Future | Google Gemini AI API key |

**Production (Render):** Set all variables in the Render dashboard. Never commit `.env`.

**Aiven database:** The `DATABASE_URL` must include `?sslmode=require`:
```
DATABASE_URL=postgresql://user:password@host:port/database?sslmode=require
```

---

## Development

```bash
# Start the development server with hot reload
npm run dev
```

The server starts on `http://localhost:3001` by default.

```bash
# Type-check without compiling
npm run typecheck

# Lint
npm run lint

# Format
npm run format
```

---

## Build and production start

```bash
# Compile TypeScript to dist/
npm run build

# Start the compiled production server
npm start
```

---

## Testing

```bash
# Run all tests once
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

Tests do not require a live database. Database-dependent tests are skipped when no connection is available.

---

## Database (Prisma)

### Generate the client after schema changes

```bash
npm run db:generate
```

### Create a new migration (development)

```bash
npx prisma migrate dev --name describe_your_change_here
```

Always give migrations descriptive names (e.g., `add_farmer_verification_fields`).

### Apply migrations to production

```bash
npx prisma migrate deploy
```

This is run automatically as the Render release command before each deployment.

### Never use `prisma db push` in production

`db push` bypasses the migration history. Always use `prisma migrate dev` (development) or `prisma migrate deploy` (production).

### View your data

```bash
npm run db:studio
```

---

## Health check

```
GET /api/v1/health
```

Returns application liveness status. Used by Render's health check configuration.

```json
{
  "success": true,
  "message": "PADP Digital backend is running.",
  "data": {
    "status": "healthy",
    "service": "PADP Digital API",
    "timestamp": "2026-12-12T00:00:00.000Z",
    "uptime": 42
  }
}
```

```
GET /api/v1/health/db
```

Returns database connectivity status. Returns `503` if the database is unreachable.

---

## Folder structure

```
backend/
├── prisma/
│   ├── schema.prisma          # Database schema (Prisma DSL)
│   └── migrations/            # Applied migration files
├── src/
│   ├── app.ts                 # Express app factory (no server.listen here)
│   ├── server.ts              # HTTP server entry point + graceful shutdown
│   ├── config/
│   │   ├── env.ts             # Validated environment variable access
│   │   ├── app.config.ts      # Derived application configuration
│   │   └── database.ts        # Prisma client singleton
│   ├── common/
│   │   ├── errors/            # AppError class hierarchy
│   │   ├── middleware/
│   │   │   ├── errorHandler.ts   # Global error handler + 404 handler
│   │   │   ├── security.ts       # helmet, cors, rate limiting, body parsing
│   │   │   └── validate.ts       # Joi validation middleware factory
│   │   └── responses/
│   │       └── apiResponse.ts    # Standardised response builders
│   ├── health/
│   │   └── health.controller.ts  # GET /api/v1/health, GET /api/v1/health/db
│   ├── infrastructure/
│   │   └── logging/
│   │       ├── logger.ts         # Pino logger singleton
│   │       ├── requestLogger.ts  # HTTP request logging middleware
│   │       └── index.ts
│   ├── modules/               # Business modules (added in future phases)
│   └── routes/
│       └── index.ts           # Root API router — mounts all module routers
└── tests/
    ├── unit/                  # Unit tests
    └── integration/           # Integration tests (uses supertest)
```

---

## API response format

All responses use this envelope:

**Success:**
```json
{
  "success": true,
  "message": "Operation completed.",
  "data": {}
}
```

**Error:**
```json
{
  "success": false,
  "message": "Request validation failed.",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": [
      { "field": "email", "message": "email is required" }
    ]
  }
}
```

---

## Render deployment

| Setting | Value |
|---|---|
| Build command | `npm ci && npx prisma generate && npm run build` |
| Start command | `node dist/server.js` |
| Release command | `npx prisma migrate deploy` |
| Health check path | `/api/v1/health/live` (or `/api/v1/health`) |

If email delivery is enabled as a separate process, deploy a worker using:

| Setting | Value |
|---|---|
| Build command | `npm ci && npx prisma generate && npm run build` |
| Start command | `npm run worker:email` |

Worker requires `EMAIL_WORKER_ENABLED=true` and valid Brevo/database configuration. Do not run the worker twice against the same queue without confirming idempotency/operational needs.

**Pre-deploy checklist (production):** set required env vars, confirm Aiven PostgreSQL SSL `DATABASE_URL`, run migrations with `prisma migrate deploy` only during controlled release, confirm CORS `FRONTEND_URL`, and verify health/readiness after deploy.

---

## Migrations log

See `MIGRATIONS.md` for the history of all applied database migrations.

See `DATABASE.md` for the full database architecture documentation.

---

## Development phases

Phases 1–13 modules are implemented in the codebase (foundation, DB, auth/RBAC, farmers, extension, programmes, notifications/Brevo, analytics/reporting, media/Cloudinary, AI/Gemini, USSD, customer care). Phase 14 focused on integration, security hardening, verification, and deployment readiness.

**Scope note:** Agricultural Input and Inventory Management is permanently removed and must not be reintroduced.

See `PHASE14_COMPLETION_REPORT.md` for the final integration/QA/deployment readiness report.

---

*PADP Digital — Research synthesis and prototype platform. Not an official PADP publication.*
