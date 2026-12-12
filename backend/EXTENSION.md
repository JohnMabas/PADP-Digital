# PADP Digital — Phase 6: Extension Services Management

> Phase 6 implementation reference.

---

## 1. Module Overview

The extension services module (`src/modules/extension/`) manages all agricultural extension activities conducted by PADP field officers. It supports farmers who have no smartphone, internet access, email address or personal platform account — all data is entered by authorised officers.

### Module files

| File | Purpose |
|---|---|
| `extension.ref.ts` | Unique reference code generators (PADP-VIS-*, PADP-REC-*, PADP-ENQ-*, PADP-FUP-*, PADP-ADV-*) |
| `extension.validation.ts` | All Joi schemas for Phase 6 inputs |
| `visits.service.ts` | Extension visit CRUD and status transitions |
| `observations.service.ts` | Field observation management |
| `recommendations.service.ts` | Extension recommendation management |
| `enquiries.service.ts` | Farmer enquiry management with assignment history |
| `advisories.service.ts` | Agricultural advisory lifecycle |
| `followups.service.ts` | Follow-up scheduling, completion and rescheduling |
| `analytics.service.ts` | Dashboard metrics and report endpoints |
| `extension.controller.ts` | Thin HTTP controllers |
| `extension.routes.ts` | Route definitions with permission middleware |

---

## 2. Database Changes

### Migration: `20261212111938_phase6_extension_services`

**New enums (11):**

| Enum | Values |
|---|---|
| `visit_status` | `PLANNED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `RESCHEDULED` |
| `observation_category` | `PEST_PROBLEM`, `CROP_DISEASE`, `SOIL_CONDITION`, `WATER_IRRIGATION`, `WEED_MANAGEMENT`, `CROP_GROWTH`, `WEATHER_CHALLENGE`, `FARM_MANAGEMENT`, `OTHER` |
| `observation_severity` | `LOW`, `MODERATE`, `HIGH`, `CRITICAL` |
| `recommendation_status` | `PROVIDED`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `NOT_IMPLEMENTED`, `NEEDS_REVIEW` |
| `recommendation_category` | `CROP_PRODUCTION`, `PEST_MANAGEMENT`, `DISEASE_CONTROL`, `SOIL_MANAGEMENT`, `IRRIGATION`, `FARM_MANAGEMENT`, `HARVEST_POST_HARVEST`, `OTHER` |
| `enquiry_priority` | `LOW`, `NORMAL`, `HIGH`, `URGENT` |
| `enquiry_status` | `OPEN`, `ASSIGNED`, `IN_PROGRESS`, `RESPONDED`, `RESOLVED`, `CLOSED` |
| `enquiry_category` | `CROP_PRODUCTION`, `PEST_MANAGEMENT`, `PLANT_DISEASE`, `SOIL_MANAGEMENT`, `IRRIGATION`, `LIVESTOCK`, `FARM_MANAGEMENT`, `WEATHER_CHALLENGES`, `OTHER` |
| `advisory_lifecycle_status` | `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `REJECTED`, `ARCHIVED` |
| `advisory_category` | `CROP_PRODUCTION`, `PEST_DISEASE_PREVENTION`, `SOIL_MANAGEMENT`, `IRRIGATION_WATER`, `WEATHER_GUIDANCE`, `FARM_MANAGEMENT`, `HARVEST_POST_HARVEST`, `OTHER` |
| `ext_follow_up_status` | `PENDING`, `SCHEDULED`, `COMPLETED`, `OVERDUE`, `CANCELLED`, `RESCHEDULED` |

**Extended tables:**

| Table | Fields added |
|---|---|
| `extension_visits` | `visit_reference` (unique), `visit_status`, `created_by_id`, `activities_discussed`, `farmer_challenges`, `crops_observed`, `farm_condition`, `problems_identified`, `remarks`, `original_visit_date` |
| `advisories` | `advisory_ref`, `category`, `lifecycle_status`, `target_audience`, `media_url`, `expires_at`, `reviewed_by_id`, `reviewed_at`, `rejection_reason` |

**New tables:**

| Table | Purpose |
|---|---|
| `field_observations` | Structured observations recorded during extension visits |
| `extension_recommendations` | Extension recommendations with workflow status |
| `farmer_enquiries` | Formal farmer enquiries with priority, assignment history, and response tracking |
| `enquiry_assignment_history` | Immutable log of every enquiry reassignment |
| `extension_follow_ups` | Scheduled follow-up actions with rescheduling support |

---

## 3. Extension Visit Workflow

```
PLANNED → IN_PROGRESS → COMPLETED
PLANNED → CANCELLED
PLANNED → RESCHEDULED → PLANNED (new date)
IN_PROGRESS → CANCELLED
IN_PROGRESS → RESCHEDULED
```

Invalid transitions throw `BusinessRuleError` (422). Completed and cancelled visits cannot be edited — only their status is immutable.

**Visit reference format:** `PADP-VIS-XXXXXXXX` (8 random uppercase hex chars, unique, immutable after creation)

---

## 4. Enquiry Workflow

```
OPEN → ASSIGNED (on first assignment)
ASSIGNED → IN_PROGRESS
IN_PROGRESS → RESPONDED
RESPONDED → RESOLVED
RESOLVED → CLOSED
```

Every assignment records an `EnquiryAssignmentHistory` row (immutable). The previous and new officer, assigner, and timestamp are preserved.

**Enquiry reference format:** `PADP-ENQ-XXXXXXXX`

---

## 5. Advisory Approval Workflow

```
DRAFT → PENDING_REVIEW (officer submits)
PENDING_REVIEW → APPROVED (reviewer approves)
PENDING_REVIEW → REJECTED (reviewer rejects — reason required)
APPROVED → PUBLISHED (authorised publisher)
PUBLISHED → ARCHIVED
REJECTED → PENDING_REVIEW (officer resubmits after edits)
```

**Security rules:**
- The advisory author cannot review their own advisory (`BusinessRuleError` 422)
- Only `APPROVED` advisories can be published
- Only `DRAFT` or `REJECTED` advisories can be edited
- Expired advisories (`expiresAt < now`) are excluded from default list queries

**Advisory reference format:** `PADP-ADV-XXXXXXXX`

---

## 6. Follow-Up Workflow

```
PENDING → SCHEDULED → COMPLETED
PENDING → RESCHEDULED (preserves previousScheduledDate)
SCHEDULED → RESCHEDULED
PENDING/SCHEDULED → CANCELLED
```

Rescheduling always stores the previous `scheduledDate` in `previousScheduledDate` for auditability.

**Follow-up reference format:** `PADP-FUP-XXXXXXXX`

---

## 7. API Endpoints

### Extension Visits — `/api/v1/extension/visits`

| Method | Path | Permission |
|---|---|---|
| `POST` | `/extension/visits` | `extension.visits.create` |
| `GET` | `/extension/visits` | `extension.visits.view` |
| `GET` | `/extension/visits/:visitId` | `extension.visits.view` |
| `PATCH` | `/extension/visits/:visitId` | `extension.visits.update` |
| `PATCH` | `/extension/visits/:visitId/status` | `extension.visits.update` |
| `GET` | `/farmers/:farmerId/extension-visits` | `extension.visits.view` |

### Field Observations

| Method | Path | Permission |
|---|---|---|
| `POST` | `/extension/visits/:visitId/observations` | `extension.observations.create` |
| `GET` | `/extension/visits/:visitId/observations` | `extension.observations.view` |
| `GET` | `/extension/observations` | `extension.observations.view` |
| `GET` | `/extension/observations/:observationId` | `extension.observations.view` |
| `PATCH` | `/extension/observations/:observationId` | `extension.observations.update` |

### Recommendations

| Method | Path | Permission |
|---|---|---|
| `POST` | `/extension/visits/:visitId/recommendations` | `extension.recommendations.create` |
| `GET` | `/extension/recommendations` | `extension.recommendations.view` |
| `GET` | `/extension/recommendations/:recommendationId` | `extension.recommendations.view` |
| `PATCH` | `/extension/recommendations/:recommendationId` | `extension.recommendations.update` |

### Farmer Enquiries

| Method | Path | Permission |
|---|---|---|
| `POST` | `/extension/enquiries` | `extension.enquiries.create` |
| `GET` | `/extension/enquiries` | `extension.enquiries.view` |
| `GET` | `/extension/enquiries/:enquiryId` | `extension.enquiries.view` |
| `PATCH` | `/extension/enquiries/:enquiryId` | `extension.enquiries.create` |
| `PATCH` | `/extension/enquiries/:enquiryId/assign` | `extension.enquiries.assign` |
| `POST` | `/extension/enquiries/:enquiryId/respond` | `extension.enquiries.respond` |
| `PATCH` | `/extension/enquiries/:enquiryId/resolve` | `extension.enquiries.respond` |

### Advisories

| Method | Path | Permission |
|---|---|---|
| `POST` | `/extension/advisories` | `extension.advisories.create` |
| `GET` | `/extension/advisories` | authenticated |
| `GET` | `/extension/advisories/:advisoryId` | authenticated |
| `PATCH` | `/extension/advisories/:advisoryId` | `extension.advisories.create` |
| `POST` | `/extension/advisories/:advisoryId/submit-review` | `extension.advisories.create` |
| `POST` | `/extension/advisories/:advisoryId/approve` | `extension.advisories.approve` |
| `POST` | `/extension/advisories/:advisoryId/reject` | `extension.advisories.review` |
| `POST` | `/extension/advisories/:advisoryId/publish` | `extension.advisories.publish` |
| `PATCH` | `/extension/advisories/:advisoryId/archive` | `extension.advisories.create` |

### Follow-ups

| Method | Path | Permission |
|---|---|---|
| `POST` | `/extension/follow-ups` | `extension.followups.create` |
| `GET` | `/extension/follow-ups` | `extension.followups.view` |
| `GET` | `/extension/follow-ups/:followUpId` | `extension.followups.view` |
| `PATCH` | `/extension/follow-ups/:followUpId` | `extension.followups.update` |
| `PATCH` | `/extension/follow-ups/:followUpId/complete` | `extension.followups.update` |
| `PATCH` | `/extension/follow-ups/:followUpId/reschedule` | `extension.followups.update` |

### Analytics

| Method | Path | Permission |
|---|---|---|
| `GET` | `/extension/dashboard` | `extension.reports.view` |
| `GET` | `/extension/reports/visits` | `extension.reports.view` |
| `GET` | `/extension/reports/enquiries` | `extension.reports.view` |
| `GET` | `/extension/reports/follow-ups` | `extension.reports.view` |

---

## 8. Permissions Added

### New granular permissions (23)

```
extension.visits.view       extension.visits.create
extension.visits.update     extension.visits.complete
extension.observations.view extension.observations.create   extension.observations.update
extension.recommendations.view extension.recommendations.create extension.recommendations.update
extension.enquiries.view    extension.enquiries.create
extension.enquiries.assign  extension.enquiries.respond
extension.advisories.view   extension.advisories.create
extension.advisories.review extension.advisories.approve    extension.advisories.publish
extension.followups.view    extension.followups.create       extension.followups.update
extension.reports.view
```

Existing coarse permissions (`extension.view`, `extension.create_visit`, `extension.update_visit`, `extension.assign_officer`, `extension.manage_advisories`) are retained for backward compatibility.

---

## 9. Geographical Access

All extension service data is scoped to the authenticated officer's geographical assignment via `buildGeographicalFilter(scope)` from `rbac.service.ts`.

- Officers can only create/view visits, observations, enquiries, and follow-ups for farmers within their assigned cell/block/zone.
- Dashboard metrics are filtered to the user's scope before aggregation.
- Attempting to access out-of-scope records returns `403` (not `404`).
- `ADMIN` and `PROGRAMME_MANAGER` roles are institution-wide and bypass geographical restrictions.

---

## 10. Audit Logging

All sensitive actions create `AuditLog` entries in the same Prisma transaction:

| Action | Trigger |
|---|---|
| `EXTENSION_VISIT_CREATED` | Visit created |
| `EXTENSION_VISIT_UPDATED` | Visit fields updated |
| `EXTENSION_VISIT_STATUS_CHANGED` | Visit status transitioned |
| `FIELD_OBSERVATION_CREATED` | Observation recorded |
| `FIELD_OBSERVATION_UPDATED` | Observation updated |
| `EXTENSION_RECOMMENDATION_CREATED` | Recommendation created |
| `EXTENSION_RECOMMENDATION_UPDATED` | Recommendation updated |
| `FARMER_ENQUIRY_CREATED` | Enquiry registered |
| `FARMER_ENQUIRY_UPDATED` | Enquiry fields updated |
| `FARMER_ENQUIRY_ASSIGNED` | Enquiry assigned or reassigned |
| `FARMER_ENQUIRY_RESPONDED` | Response recorded |
| `FARMER_ENQUIRY_RESOLVED` | Enquiry resolved |
| `ADVISORY_CREATED` | Advisory draft created |
| `ADVISORY_UPDATED` | Advisory content updated |
| `ADVISORY_SUBMITTED_FOR_REVIEW` | Submitted for review |
| `ADVISORY_REVIEWED` | Approved or rejected |
| `ADVISORY_PUBLISHED` | Published |
| `ADVISORY_ARCHIVED` | Archived |
| `EXTENSION_FOLLOW_UP_CREATED` | Follow-up scheduled |
| `EXTENSION_FOLLOW_UP_UPDATED` | Follow-up updated |
| `EXTENSION_FOLLOW_UP_COMPLETED` | Marked complete |
| `EXTENSION_FOLLOW_UP_RESCHEDULED` | Rescheduled (preserves old date) |

---

## 11. Testing

### Unit tests

| File | Coverage |
|---|---|
| `tests/unit/extension.ref.test.ts` | Reference generators: format, uniqueness, slug generation |
| `tests/unit/extension.validation.test.ts` | All Joi schemas: required fields, enums, conditional rules, mass-assignment prevention |

### How to run

```bash
# All tests
npm test

# Phase 6 unit tests only
npm test -- --testPathPattern="extension"
```

### Test results

- 244 / 244 tests pass (15 suites)
- TypeScript: 0 errors
- Production build: clean
- All Phase 1–5 tests unaffected

---

## 12. Outstanding PADP Decisions

1. **Visit types** — The current enum has `SCHEDULED`, `UNSCHEDULED`, `FOLLOW_UP`. PADP may require additional visit types (e.g. `CROP_INSPECTION`, `FARMER_TRAINING`, `DEMONSTRATION`). These can be added as a new migration without breaking existing records.
2. **Advisory approval authority** — The current system allows any user with `extension.advisories.review` to approve. PADP must specify which roles are authorised reviewers and approvers.
3. **Enquiry SLA** — No time-based SLA enforcement exists for enquiry resolution. If PADP requires escalation after N days, this needs a background job (Phase 8+).
4. **Observation image uploads** — `imageUrl` is a plain text field. Full Cloudinary integration is Phase 10.
5. **Livestock enquiry category** — The `LIVESTOCK` enquiry category is included. PADP should confirm whether livestock falls within the extension scope.
6. **Overdue follow-up detection** — Currently identified by query (`scheduledDate < now AND status NOT IN COMPLETED/CANCELLED`). Automatic status updates to `OVERDUE` would require a background scheduler (Phase 8+).

---

*Phase 6 implemented: 2026-12-12 | PADP Digital — Prototype platform, not an official PADP publication.*
