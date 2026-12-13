# ANALYTICS.md

> Phase 9 implementation reference — Dashboard Analytics and Reporting.

---

## 1. Module Overview

The analytics module (`src/modules/analytics/`) provides comprehensive, permission-scoped analytics, reporting, and export capabilities across all PADP Digital modules.

### Module files

| File | Purpose |
|---|---|
| `dashboard.service.ts` | Role-scoped dashboard (institution, zonal, block/cell) |
| `farmer.analytics.service.ts` | Farmer registry analytics |
| `extension.analytics.service.ts` | Extension service analytics |
| `programme.analytics.service.ts` | Programme and beneficiary analytics |
| `geography.analytics.service.ts` | Geographical aggregation (zone→block→cell→village) |
| `kpi.service.ts` | KPI calculations with defined formulas |
| `reports.service.ts` | Paginated report datasets |
| `export.service.ts` | CSV and Excel-compatible exports (formula-injection safe) |
| `analytics.validation.ts` | Joi schemas for all analytics inputs |
| `analytics.controller.ts` | Thin HTTP controllers |
| `analytics.routes.ts` | Route definitions with RBAC middleware |

---

## 2. Database Changes

### Migration: `20261213090000_phase9_analytics_reporting`

**New enum:** `report_export_status` (PENDING/PROCESSING/COMPLETED/FAILED/EXPIRED)

**New indexes on `farmers` table:**
- `farmers_created_at_idx` — supports date-range analytics on registrations
- `farmers_registration_date_idx` — supports registration date filters

**New table:** `report_exports` — tracks export request history with filters, status, row count

---

## 3. Analytics API Endpoints

### Dashboard (`/api/v1/analytics`)

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/analytics/dashboard` | `analytics.dashboard` | Role-scoped dashboard (auto-resolves scope from session) |
| GET | `/analytics/dashboard/summary` | `analytics.dashboard` | Institution/scope dashboard summary |
| GET | `/analytics/dashboard/trends` | `analytics.dashboard` | 12-month new farmers + completed visits trend |
| GET | `/analytics/dashboard/kpi` | `analytics.kpi` | KPI metrics |

### Farmer analytics

| Path | Description |
|---|---|
| `/analytics/farmers/summary` | Total, verified, pending, rejected farmers |
| `/analytics/farmers/registrations` | Registrations over time (monthly) |
| `/analytics/farmers/verification` | Verification status breakdown |
| `/analytics/farmers/geographical-distribution` | Farmers by zone |
| `/analytics/farmers/crops` | Top 20 crop distributions |

### Extension analytics

| Path | Description |
|---|---|
| `/analytics/extension/summary` | Visits, farmers reached, enquiries, follow-ups |
| `/analytics/extension/visits` | Visit status and type breakdown |
| `/analytics/extension/officers` | Top 20 officers by visit count |
| `/analytics/extension/follow-ups` | Follow-up status and completion rate |
| `/analytics/extension/enquiries` | Enquiry status and resolution rate |
| `/analytics/extension/advisories` | Advisory lifecycle status breakdown |

### Programme analytics

| Path | Description |
|---|---|
| `/analytics/programmes/summary` | Programmes, applications, beneficiaries, activities |
| `/analytics/programmes/applications` | Application status and approval rate |
| `/analytics/programmes/beneficiaries` | Beneficiary lifecycle status |
| `/analytics/programmes/activities` | Activity status and completion rate |
| `/analytics/programmes/attendance` | Attendance totals and rate |
| `/analytics/programmes/outcomes` | Outcomes total and verified count |

### Geographical analytics

| Path | Description |
|---|---|
| `/analytics/geography` | Institution-wide zone summaries |
| `/analytics/geography/zones/:zoneId` | Zone drill-down with block breakdown |
| `/analytics/geography/blocks/:blockId` | Block drill-down with cell breakdown |
| `/analytics/geography/cells/:cellId` | Cell drill-down with village breakdown |
| `/analytics/geography/villages/:villageId` | Village summary |

### Reports (`/api/v1/reports`)

| Path | Report type |
|---|---|
| `/reports/farmers` | Farmer registration report |
| `/reports/farmers/verification` | Farmer verification report |
| `/reports/extension/visits` | Extension visits report |
| `/reports/extension/enquiries` | Farmer enquiries report |
| `/reports/extension/follow-ups` | Follow-up report |
| `/reports/programmes` | Programme status report |
| `/reports/programmes/beneficiaries` | Beneficiary report |
| `/reports/programmes/applications` | Programme application report |

### Exports

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/reports/export` | `reports.export` | Export report to CSV or Excel |
| GET | `/reports/exports` | `reports.history` | List own export history |
| GET | `/reports/exports/:exportId` | `reports.history` | Get export record |

---

## 4. KPI Definitions

All KPI values are percentages (0–100) unless stated otherwise. Denominators of 0 always return 0.

### Farmer Registration

| KPI | Formula | Denominator | Numerator |
|---|---|---|---|
| `verificationRate` | (verified / total) × 100 | Total farmers in scope | Verified farmers |
| `newInPeriod` | Count | — | Farmers created within date range |

### Extension Service Delivery

| KPI | Formula | Denominator | Numerator |
|---|---|---|---|
| `followUpCompletionRate` | (completed / total) × 100 | Total follow-ups | Completed follow-ups |
| `enquiryResolutionRate` | (resolved+closed / total) × 100 | Total enquiries | Resolved + closed enquiries |

### Programme Implementation

| KPI | Formula | Denominator | Numerator |
|---|---|---|---|
| `applicationApprovalRate` | (approved / (approved+rejected)) × 100 | Approved + rejected applications | Approved applications |
| `activityCompletionRate` | (completed / total) × 100 | Total activities | Completed activities |
| `attendanceRate` | (present / (present+absent+excused)) × 100 | Present + absent + excused | Present |

**[REQUIRES PADP VALIDATION]** No official performance targets are defined. Target values must be formally approved by PADP before implementation.

---

## 5. Export Service

### Supported formats

| Format | MIME type | Library |
|---|---|---|
| CSV | `text/csv` | Built-in string builder |
| Excel (.xlsx) | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | `xlsx` v0.18.5 |

### Security

- **Formula injection prevention:** All cell values starting with `= + - @ |` are prefixed with a single quote (`'`) before writing.
- **CSV escaping:** Fields containing commas, quotes, or newlines are double-quoted; embedded quotes are doubled.
- **Safe filenames:** Report type is sanitised (only `[a-zA-Z0-9_-]` allowed), combined with ISO timestamp.
- **Maximum rows:** 10,000 rows per export. Large datasets are batched at the query level.
- **No sensitive fields:** Exports never include passwords, tokens, session IDs, or unnecessary personal data.

### Supported report types for export

`farmer_registration`, `farmer_verification`, `extension_visits`, `enquiries`, `follow_ups`, `programme_status`, `beneficiaries`, `programme_applications`

---

## 6. Permissions

| Code | Meaning |
|---|---|
| `analytics.dashboard` | View role-scoped analytics dashboard |
| `analytics.farmers` | View farmer registry analytics |
| `analytics.extension` | View extension service analytics |
| `analytics.programmes` | View programme analytics |
| `analytics.geography` | View geographical analytics |
| `analytics.kpi` | View KPI metrics |
| `reports.view` | View paginated report data |
| `reports.export` | Export reports to CSV/Excel |
| `reports.export_sensitive` | Export restricted personal data |
| `reports.view_institutional` | View institution-wide reports |
| `reports.history` | View own export history |

---

## 7. Geographical Scope Enforcement

Every analytics endpoint resolves the user's scope from their active `StaffAssignment` via `loadUserPermissions()`. The scope is then passed to `buildGeographicalFilter()` which produces a Prisma `WHERE` fragment.

| Scope type | `zoneIds` value | Access |
|---|---|---|
| Institution-wide | `null` | All zones |
| Zone-scoped | `['zone-id']` | Named zone only |
| No assignment | `[]` | No access |

A zone-scoped user who attempts to pass a different `zoneId` filter will receive only the intersection with their authorised zones. They cannot escalate to institution-wide statistics.

---

## 8. Query Performance Notes

- All analytics counts use Prisma `count()` — no full record fetches.
- Dashboard trend uses 12 sequential monthly queries — acceptable for the expected data size.
- Geographical summary uses `Promise.all()` for parallel zone queries.
- Raw SQL is used only for the monthly registration trend grouping.
- All raw SQL uses parameterised queries (Prisma `$queryRaw` with tagged template literals).
- Maximum export rows: 10,000 — prevents unbounded memory usage.
- Recommended: add a Redis cache layer (Phase 9+) for the institution-wide dashboard if query time exceeds 2 seconds in production.

---

## 9. Testing

```bash
npx jest --testPathPattern="analytics" --no-coverage
npx jest --no-coverage
```

| File | Tests | Coverage |
|---|---|---|
| `tests/unit/analytics.test.ts` | 82 | CSV builder, formula injection, Excel output, safe filenames, all Joi schemas, KPI formulas, status distinctness, geographical scope, export content types |

---

## 10. Assumptions Requiring PADP Validation

| # | Assumption |
|---|---|
| 1 | No official KPI targets are defined. Numbers are raw metrics only. |
| 2 | 10,000 rows is a reasonable maximum for synchronous CSV/Excel export. Increase or switch to async for larger datasets. |
| 3 | The monthly trend endpoint returns the last 12 months. Period may need adjustment based on PADP reporting cycles. |
| 4 | Gender and age distribution analytics are not implemented — awaiting PADP confirmation of lawful basis and operational need. |
| 5 | The `reports.export_sensitive` permission code is registered but not yet enforced on specific fields — PADP must define which fields require this elevated permission. |
