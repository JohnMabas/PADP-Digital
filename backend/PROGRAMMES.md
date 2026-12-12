# PROGRAMMES.md

> Phase 7 implementation reference.

---

## 1. Module Overview

The programmes module (`src/modules/programmes/`) manages the full lifecycle of PADP agricultural programmes: from creation through approval, geographical targeting, beneficiary registration, activity tracking, and outcome recording.

It supports officers registering farmers who have no smartphone, email address, internet access, or individual platform account. All operations on behalf of farmers are carried out by authorised officers.

### Module files

| File | Purpose |
|---|---|
| `programmes.ref.ts` | Unique reference code generators (PADP-PRG-*, PADP-APP-*, PADP-BEN-*) |
| `programmes.validation.ts` | All Joi schemas for Phase 7 inputs |
| `programmes.service.ts` | Programme CRUD, approval workflow, status transitions |
| `geo.service.ts` | Programme geographical targeting |
| `eligibility.service.ts` | Eligibility criteria management and backend evaluation |
| `applications.service.ts` | Beneficiary application workflow |
| `beneficiaries.service.ts` | Beneficiary registration, update, and verification |
| `activities.service.ts` | Programme activities, attendance, and outcomes |
| `analytics.service.ts` | Dashboard metrics and report endpoints |
| `programmes.controller.ts` | Thin HTTP controllers |
| `programmes.routes.ts` | Route definitions with permission middleware |

---

## 2. Database Changes

### Migration: `20261212122743_phase7_programme_management`

| Field | Detail |
|---|---|
| **Applied** | 2026-12-12 |
| **Environment** | Aiven PostgreSQL (development / production) |
| **Prisma command** | `npx prisma migrate dev --name phase7_programme_management` |

**Existing Phase 2 models extended:**

| Model | Changes |
|---|---|
| `Programme` | Added `programmeRef`, `objectives`, `category`, `lifecycleStatus`, `targetBeneficiaryCount`, `implementationNotes`, `monitoringRequirements`, `expectedOutcomes`, `applicationsOpen`, `applicationOpenDate`, `applicationCloseDate`, `submittedById`, `submittedAt`, `reviewedById`, `reviewedAt`, `rejectionReason` |
| `ProgrammeBeneficiary` | Added `beneficiaryRef`, `applicationId`, `lifecycleStatus`, `eligibilityStatus`, `registrationSource`, `verificationStatus`, `verifiedById`, `verifiedAt`, `rejectionReason` |

**New models added:**

| Model | Table | Purpose |
|---|---|---|
| `ProgrammeGeographicalTarget` | `programme_geographical_targets` | Structured geographical targeting per programme |
| `ProgrammeEligibilityCriteria` | `programme_eligibility_criteria` | Configurable eligibility rules per programme |
| `ProgrammeApprovalHistory` | `programme_approval_history` | Immutable approval event log |
| `ProgrammeApplication` | `programme_applications` | Beneficiary application records |
| `BeneficiaryVerificationHistory` | `beneficiary_verification_history` | Immutable verification decision log |
| `ProgrammeActivity` | `programme_activities` | Programme activities (training, demos, etc.) |
| `ProgrammeAttendance` | `programme_attendance` | Beneficiary attendance at activities |
| `ProgrammeOutcome` | `programme_outcomes` | Recorded programme outcomes per beneficiary |

**New enumerations:**

| Enum | Values |
|---|---|
| `ProgrammeLifecycleStatus` | DRAFT, PENDING_APPROVAL, APPROVED, ACTIVE, PAUSED, COMPLETED, CANCELLED, ARCHIVED |
| `ProgrammeCategory` | FARMER_TRAINING, AGRICULTURAL_EXTENSION, CROP_PRODUCTION_DEVELOPMENT, FARMER_EDUCATION, CLIMATE_SMART_AGRICULTURE, AGRICULTURAL_DEMONSTRATION, YOUTH_AGRICULTURAL_DEVELOPMENT, WOMEN_FARMER_DEVELOPMENT, COMMUNITY_AGRICULTURAL_DEVELOPMENT, OTHER |
| `BeneficiaryLifecycleStatus` | PENDING, UNDER_REVIEW, APPROVED, REJECTED, ACTIVE, COMPLETED, WITHDRAWN, SUSPENDED |
| `RegistrationSource` | OFFICER_ASSISTED, FARMER_APPLICATION, ADMINISTRATIVE, BULK_IMPORT |
| `EligibilityResult` | ELIGIBLE, INELIGIBLE, REQUIRES_REVIEW |
| `ApplicationStatus` | DRAFT, SUBMITTED, UNDER_REVIEW, REQUIRES_INFORMATION, APPROVED, REJECTED, WITHDRAWN |
| `ActivityType` | FARMER_TRAINING, AGRICULTURAL_DEMONSTRATION, WORKSHOP, COMMUNITY_MEETING, FIELD_DEMONSTRATION, EXTENSION_SESSION, OTHER |
| `ActivityStatus` | PLANNED, IN_PROGRESS, COMPLETED, CANCELLED |
| `AttendanceStatus` | PRESENT, ABSENT, EXCUSED, PENDING |
| `OutcomeCategory` | TRAINING_COMPLETED, DEMONSTRATION_PARTICIPATION, PRACTICE_ADOPTION, ACTIVITY_COMPLETION, SKILL_ACQUISITION, OTHER |

---

## 3. Programme Lifecycle

### Status transitions

```
DRAFT ──────────────────────────────────────────────────────► CANCELLED
  │                                                                 │
  ▼                                                                 ▼
PENDING_APPROVAL ──(rejected)──► DRAFT (revise and resubmit)   ARCHIVED
  │
  ▼ (approved)
APPROVED
  │
  ▼
ACTIVE ◄──────────── PAUSED
  │                      ▲
  ├──────────────────────┘
  │
  ├──────────────────────────────────────────────────────► CANCELLED
  │                                                              │
  ▼                                                              ▼
COMPLETED ────────────────────────────────────────────────► ARCHIVED
```

**Rules:**
- A programme must be `DRAFT` before it can be submitted for approval.
- Only a user with `programmes.approve` may approve a programme.
- Self-approval is blocked: the programme manager cannot approve their own programme. **[REQUIRES PADP VALIDATION — make configurable if policy differs]**
- Rejection returns the programme to `DRAFT` and stores the rejection reason.
- Once `ARCHIVED`, no further transitions are permitted.

---

## 4. Approval Workflow

1. An authorised staff member creates a programme (`POST /api/v1/programmes`). Status: `DRAFT`.
2. The creator submits it for review (`POST /api/v1/programmes/:id/submit-review`). Status: `PENDING_APPROVAL`.
3. An authorised reviewer (needs `programmes.approve` or `programmes.reject`) reviews the programme.
4. Reviewer approves (`POST /api/v1/programmes/:id/approve`) → `APPROVED`, or rejects (`POST /api/v1/programmes/:id/reject`) → `DRAFT` with reason stored.
5. An authorised activator (`programmes.activate`) activates the programme (`POST /api/v1/programmes/:id/activate`) → `ACTIVE`.
6. Active programmes can be paused, completed, or cancelled.
7. Every workflow action is recorded in `programme_approval_history`.

**Separation of duties:**
- Self-approval is currently blocked in code. The rule is enforced if the manager ID matches the actor ID during the APPROVED transition.
- **[REQUIRES PADP VALIDATION]** Confirm whether the same officer may both create and approve programmes in exceptional circumstances.

---

## 5. Eligibility Criteria

Configure per programme via `POST /api/v1/programmes/:id/eligibility-criteria`.

| Field | Type | Meaning |
|---|---|---|
| `requireVerifiedFarmer` | boolean | Farmer must have `verificationStatus = VERIFIED` |
| `minFarmSizeHa` | decimal | Minimum total farm size in hectares |
| `maxFarmSizeHa` | decimal | Maximum total farm size in hectares |
| `requiredZoneIds` | UUID[] | Farmer must be in one of these zones |
| `requiredCellIds` | UUID[] | Farmer must be in one of these cells |
| `requiredCropCodes` | string[] | Farmer must cultivate at least one of these crops |
| `requiredGroupIds` | UUID[] | Farmer must belong to at least one of these groups |
| `additionalRequirements` | string | Free-text additional criteria |

**Evaluation outcomes:**
- `ELIGIBLE` — farmer meets all configured criteria.
- `INELIGIBLE` — farmer fails one or more criteria with specific reasons.
- `REQUIRES_REVIEW` — information is incomplete (e.g. no group membership data). The farmer is not automatically rejected.

**Security rule:** Eligibility is **always** evaluated on the backend using authoritative Prisma records. The backend never trusts a frontend-supplied `eligibilityResult`.

---

## 6. Geographical Targeting

A programme can target specific zones, blocks, cells, or villages.

```
POST /api/v1/programmes/:id/geographical-targets
{
  "zoneId": "<uuid>",         // optional
  "blockId": "<uuid>",        // optional — must belong to zoneId if both given
  "cellId": "<uuid>",         // optional — must belong to blockId if both given
  "villageId": "<uuid>"       // optional
}
```

- Parent-child consistency is validated on the backend.
- Duplicate targets are rejected.
- Targets are stored in `programme_geographical_targets`.

**[REQUIRES PADP VALIDATION]** An LGA must not be treated as a PADP zone. Use only zones created through the organisation management module.

---

## 7. Application Workflow

Applications are optional — set `applicationsOpen = true` on the programme to accept them.

```
DRAFT → SUBMITTED → UNDER_REVIEW → APPROVED ──► creates ProgrammeBeneficiary
                 │             └──► REQUIRES_INFORMATION → UNDER_REVIEW
                 └──► REJECTED
     ───► WITHDRAWN (at any active stage)
```

**Rules:**
- Duplicate active applications for the same farmer+programme are rejected.
- Applications cannot be submitted outside the configured open/close date window.
- Eligibility is re-evaluated at application creation time.
- Approval automatically creates a `ProgrammeBeneficiary` record.
- Decision reasons are stored and preserved.

---

## 8. Beneficiary Management

### Registration sources

| Source | Meaning |
|---|---|
| `OFFICER_ASSISTED` | An officer registers the farmer directly |
| `FARMER_APPLICATION` | Created from an approved application |
| `ADMINISTRATIVE` | Administrative bulk or direct registration |
| `BULK_IMPORT` | Approved bulk import |

### Lifecycle statuses

| Status | Meaning |
|---|---|
| `PENDING` | Registered but not yet reviewed |
| `UNDER_REVIEW` | Under active review |
| `APPROVED` | Approved for the programme |
| `REJECTED` | Application or enrolment rejected |
| `ACTIVE` | Actively participating |
| `COMPLETED` | Programme participation complete |
| `WITHDRAWN` | Voluntarily withdrawn |
| `SUSPENDED` | Suspended — requires authorised action to reinstate |

**Duplicate prevention:** A unique database constraint on `(programme_id, farmer_id)` prevents double-enrolment. **[REQUIRES PADP VALIDATION]** Confirm whether a documented exception for multiple enrolments in the same programme is ever needed.

---

## 9. Verification Process

```
POST /api/v1/programme-beneficiaries/:beneficiaryId/verify
{
  "decision": "VERIFIED" | "REJECTED" | "REQUIRES_CORRECTION",
  "notes": "...",
  "rejectionReason": "..." (required when REJECTED)
}
```

**Rules:**
- Only users with `programmes.beneficiaries.verify` may verify.
- The officer who enrolled the beneficiary cannot verify them (self-verification guard). **[REQUIRES PADP VALIDATION]**
- Every decision is recorded in `beneficiary_verification_history` (immutable).

---

## 10. Programme Activities and Attendance

### Activity lifecycle

```
PLANNED → IN_PROGRESS → COMPLETED
        └──────────────────────────► CANCELLED
```

### Recording attendance

```
POST /api/v1/programme-activities/:activityId/attendance
{
  "beneficiaryId": "<uuid>",
  "status": "PRESENT" | "ABSENT" | "EXCUSED" | "PENDING",
  "attendanceDate": "2027-03-15",
  "notes": "..."
}
```

A unique constraint on `(activity_id, beneficiary_id)` prevents duplicate attendance records.

---

## 11. Outcome Tracking

```
POST /api/v1/programme-beneficiaries/:beneficiaryId/outcomes
{
  "activityId": "<uuid>",          // optional — link to a specific activity
  "category": "TRAINING_COMPLETED",
  "description": "...",
  "outcomeDate": "2027-03-20",
  "evidenceRef": "..."              // optional
}
```

An outcome is marked `isVerified = false` by default. Setting `isVerified = true` via PATCH records the verifying officer's ID. **Never claim an outcome is independently verified unless a formal verification action has taken place.**

---

## 12. API Endpoints

### Programmes

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programmes` | `programmes.create` | Create a new programme |
| GET | `/api/v1/programmes` | `programmes.view` | List programmes (paginated, filterable) |
| GET | `/api/v1/programmes/:programmeId` | `programmes.view` | Get programme details |
| PATCH | `/api/v1/programmes/:programmeId` | `programmes.update` | Update a DRAFT or PAUSED programme |
| PATCH | `/api/v1/programmes/:programmeId/status` | `programmes.update` | Generic status transition |
| POST | `/api/v1/programmes/:programmeId/submit-review` | `programmes.submit_review` | Submit for approval |
| POST | `/api/v1/programmes/:programmeId/approve` | `programmes.approve` | Approve programme |
| POST | `/api/v1/programmes/:programmeId/reject` | `programmes.reject` | Reject programme |
| POST | `/api/v1/programmes/:programmeId/activate` | `programmes.activate` | Activate programme |
| POST | `/api/v1/programmes/:programmeId/pause` | `programmes.pause` | Pause programme |
| POST | `/api/v1/programmes/:programmeId/complete` | `programmes.complete` | Complete programme |
| GET | `/api/v1/programmes/:programmeId/history` | `programmes.view` | Approval history |

### Geographical Targeting

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programmes/:programmeId/geographical-targets` | `programmes.update` | Add a target |
| GET | `/api/v1/programmes/:programmeId/geographical-targets` | `programmes.view` | List targets |
| DELETE | `/api/v1/programmes/:programmeId/geographical-targets/:targetId` | `programmes.update` | Remove a target |

### Eligibility

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programmes/:programmeId/eligibility-criteria` | `programmes.eligibility.manage` | Create/update criteria |
| GET | `/api/v1/programmes/:programmeId/eligibility-criteria` | `programmes.eligibility.view` | Get criteria |
| PATCH | `/api/v1/programmes/:programmeId/eligibility-criteria` | `programmes.eligibility.manage` | Update criteria |
| POST | `/api/v1/programmes/:programmeId/evaluate-eligibility/:farmerId` | `programmes.eligibility.evaluate` | Evaluate farmer eligibility |

### Applications

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programmes/:programmeId/applications` | `programmes.applications.create` | Create application |
| GET | `/api/v1/programmes/:programmeId/applications` | `programmes.applications.view` | List programme applications |
| GET | `/api/v1/programme-applications/:applicationId` | `programmes.applications.view` | Get application |
| POST | `/api/v1/programme-applications/:applicationId/submit` | `programmes.applications.create` | Submit application |
| POST | `/api/v1/programme-applications/:applicationId/approve` | `programmes.applications.approve` | Approve application |
| POST | `/api/v1/programme-applications/:applicationId/reject` | `programmes.applications.reject` | Reject application |
| POST | `/api/v1/programme-applications/:applicationId/request-information` | `programmes.applications.review` | Request more info |
| POST | `/api/v1/programme-applications/:applicationId/withdraw` | `programmes.applications.create` | Withdraw application |

### Beneficiaries

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programmes/:programmeId/beneficiaries` | `programmes.beneficiaries.create` | Register beneficiary |
| GET | `/api/v1/programmes/:programmeId/beneficiaries` | `programmes.beneficiaries.view` | List beneficiaries |
| GET | `/api/v1/programme-beneficiaries/:beneficiaryId` | `programmes.beneficiaries.view` | Get beneficiary |
| PATCH | `/api/v1/programme-beneficiaries/:beneficiaryId` | `programmes.beneficiaries.update` | Update beneficiary |
| POST | `/api/v1/programme-beneficiaries/:beneficiaryId/verify` | `programmes.beneficiaries.verify` | Verify beneficiary |
| POST | `/api/v1/programme-beneficiaries/:beneficiaryId/reject` | `programmes.beneficiaries.verify` | Reject beneficiary verification |
| GET | `/api/v1/farmers/:farmerId/programmes` | `programmes.view` | List farmer's programmes |

### Activities

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programmes/:programmeId/activities` | `programmes.activities.create` | Create activity |
| GET | `/api/v1/programmes/:programmeId/activities` | `programmes.activities.view` | List activities (paginated) |
| GET | `/api/v1/programme-activities/:activityId` | `programmes.activities.view` | Get activity |
| PATCH | `/api/v1/programme-activities/:activityId` | `programmes.activities.update` | Update activity |
| PATCH | `/api/v1/programme-activities/:activityId/status` | `programmes.activities.update` | Update activity status |

### Attendance

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programme-activities/:activityId/attendance` | `programmes.attendance.manage` | Record attendance |
| GET | `/api/v1/programme-activities/:activityId/attendance` | `programmes.activities.view` | List attendance |
| PATCH | `/api/v1/programme-attendance/:attendanceId` | `programmes.attendance.manage` | Update attendance |

### Outcomes

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/programme-beneficiaries/:beneficiaryId/outcomes` | `programmes.outcomes.manage` | Record outcome |
| GET | `/api/v1/programme-beneficiaries/:beneficiaryId/outcomes` | `programmes.activities.view` | List outcomes |
| PATCH | `/api/v1/programme-outcomes/:outcomeId` | `programmes.outcomes.manage` | Update outcome |

### Analytics and Reports

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/api/v1/programmes/dashboard` | `programmes.reports.view` | Programme dashboard metrics |
| GET | `/api/v1/programmes/reports/beneficiaries` | `programmes.reports.view` | Beneficiary report |
| GET | `/api/v1/programmes/reports/applications` | `programmes.reports.view` | Application report |
| GET | `/api/v1/programmes/reports/activities` | `programmes.reports.view` | Activity report |
| GET | `/api/v1/programmes/reports/outcomes` | `programmes.reports.view` | Outcome report |

---

## 13. Permissions

| Permission code | Meaning |
|---|---|
| `programmes.view` | View programme records within scope |
| `programmes.create` | Create new programmes |
| `programmes.update` | Update programme details |
| `programmes.submit_review` | Submit a draft for approval |
| `programmes.approve` | Approve a submitted programme |
| `programmes.reject` | Reject a submitted programme |
| `programmes.activate` | Activate an approved programme |
| `programmes.pause` | Pause an active programme |
| `programmes.complete` | Mark a programme as completed |
| `programmes.eligibility.view` | View eligibility criteria |
| `programmes.eligibility.manage` | Create and update eligibility criteria |
| `programmes.eligibility.evaluate` | Evaluate farmer eligibility |
| `programmes.applications.view` | View applications |
| `programmes.applications.create` | Submit applications |
| `programmes.applications.review` | Review applications (request info) |
| `programmes.applications.approve` | Approve applications |
| `programmes.applications.reject` | Reject applications |
| `programmes.beneficiaries.view` | View beneficiaries |
| `programmes.beneficiaries.create` | Register beneficiaries |
| `programmes.beneficiaries.update` | Update beneficiary details |
| `programmes.beneficiaries.verify` | Verify or reject beneficiaries |
| `programmes.activities.view` | View activities |
| `programmes.activities.create` | Create activities |
| `programmes.activities.update` | Update activities |
| `programmes.attendance.manage` | Record and update attendance |
| `programmes.outcomes.manage` | Record and update outcomes |
| `programmes.reports.view` | View programme analytics |
| `programmes.reports.export` | Export report data |

---

## 14. Example Request and Response Payloads

### Create a programme

```json
POST /api/v1/programmes
{
  "name": "2027 Maize Planting Support Programme",
  "code": "MAIZE-PLANT-2027",
  "description": "Supports verified smallholder maize farmers with training and demonstration.",
  "category": "CROP_PRODUCTION_DEVELOPMENT",
  "startDate": "2027-03-01",
  "endDate": "2027-10-31",
  "departmentId": "<department-uuid>",
  "targetBeneficiaryCount": 500,
  "implementationNotes": "Officers to register farmers in target cells.",
  "expectedOutcomes": "500 farmers trained on improved maize planting methods."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Programme created.",
  "data": {
    "id": "<uuid>",
    "programmeRef": "PADP-PRG-A1B2C3D4",
    "name": "2027 Maize Planting Support Programme",
    "code": "MAIZE-PLANT-2027",
    "lifecycleStatus": "DRAFT",
    ...
  }
}
```

### Evaluate eligibility

```json
POST /api/v1/programmes/:programmeId/evaluate-eligibility/:farmerId
```

**Response:**
```json
{
  "success": true,
  "data": {
    "result": "INELIGIBLE",
    "reasons": [
      "Farmer profile must be verified. Current status: PENDING.",
      "Farmer is not in a required zone for this programme."
    ],
    "farmerId": "<farmer-uuid>",
    "programmeId": "<programme-uuid>"
  }
}
```

### Dashboard metrics

```json
GET /api/v1/programmes/dashboard?category=FARMER_TRAINING

{
  "success": true,
  "data": {
    "programmes": {
      "total": 12,
      "draft": 3,
      "pendingApproval": 2,
      "approved": 1,
      "active": 5,
      "completed": 1,
      "cancelled": 0
    },
    "applications": {
      "total": 345,
      "approved": 210,
      "rejected": 45,
      "pending": 90
    },
    "beneficiaries": {
      "total": 210,
      "verified": 180,
      "active": 165,
      "completed": 15
    },
    "activities": { "total": 28, "completed": 12 },
    "outcomes": { "total": 95, "verified": 60 }
  }
}
```

---

## 15. Audit Logging

The following actions are written to `audit_logs`:

| Action | Trigger |
|---|---|
| `PROGRAMME_CREATED` | Programme created |
| `PROGRAMME_UPDATED` | Programme fields updated |
| `PROGRAMME_PENDING_APPROVAL` | Submitted for review |
| `PROGRAMME_APPROVED` | Approved by reviewer |
| `PROGRAMME_REJECTED` | Rejected by reviewer |
| `PROGRAMME_ACTIVE` | Activated |
| `PROGRAMME_PAUSED` | Paused |
| `PROGRAMME_COMPLETED` | Completed |
| `PROGRAMME_ELIGIBILITY_UPDATED` | Eligibility criteria changed |
| `PROGRAMME_GEO_TARGET_ADDED` | Geographical target added |
| `PROGRAMME_GEO_TARGET_REMOVED` | Geographical target removed |
| `PROGRAMME_APPLICATION_CREATED` | Application created |
| `PROGRAMME_APPLICATION_SUBMITTED` | Application submitted |
| `PROGRAMME_APPLICATION_APPROVED` | Application approved |
| `PROGRAMME_APPLICATION_REJECTED` | Application rejected |
| `PROGRAMME_APPLICATION_WITHDRAWN` | Application withdrawn |
| `BENEFICIARY_CREATED` | Beneficiary enrolled |
| `BENEFICIARY_UPDATED` | Beneficiary updated |
| `BENEFICIARY_VERIFIED` | Beneficiary verified |
| `BENEFICIARY_REJECTED` | Beneficiary rejected |
| `PROGRAMME_ACTIVITY_CREATED` | Activity created |
| `PROGRAMME_ACTIVITY_UPDATED` | Activity updated |
| `PROGRAMME_ACTIVITY_STATUS_CHANGED` | Activity status changed |
| `ATTENDANCE_RECORDED` | Attendance recorded |
| `PROGRAMME_OUTCOME_CREATED` | Outcome recorded |

---

## 16. Testing

### Run all Phase 7 tests

```bash
# All tests
npx jest --no-coverage

# Phase 7 unit tests only
npx jest --testPathPattern="programmes" --no-coverage
```

### Test files

| File | Tests | Coverage |
|---|---|---|
| `tests/unit/programmes.test.ts` | 66 | Reference generators, status transitions, Joi schemas, eligibility logic |
| `tests/unit/programmes.validation.test.ts` | 180 | Comprehensive Joi schema tests for all Phase 7 inputs |
| `tests/unit/programmes.logic.test.ts` | 67 | Status transitions, eligibility rules, approval workflow, duplicate prevention |

---

## 17. Assumptions Requiring PADP Validation

The following design decisions require confirmation from PADP before production deployment:

| # | Assumption | Impact |
|---|---|---|
| 1 | The programme manager cannot approve their own programme (self-approval blocked). | If PADP allows self-approval in exceptional cases, the guard in `programmes.service.ts:transitionProgrammeStatus` must be made configurable. |
| 2 | A rejected programme returns to `DRAFT` status so it can be revised and resubmitted. | Confirm whether a separate `REJECTED` lifecycle status is preferred over re-using `DRAFT`. |
| 3 | The officer who enrolled a beneficiary cannot verify them (self-verification guard). | Confirm if PADP policy requires separation of enrolment and verification. |
| 4 | ProgrammeCategory values are working placeholders and not official PADP categories. | Confirm and replace with officially approved programme categories. |
| 5 | A farmer with no group memberships at all triggers `REQUIRES_REVIEW` rather than `INELIGIBLE` for group requirements. | Confirm whether missing data should result in outright rejection or manual review. |
| 6 | The duplicate beneficiary enrolment constraint is a strict one-enrolment-per-programme rule. | Confirm whether any PADP programme type allows multiple enrolments (e.g. phased programmes). |
| 7 | StaffRole enum values are working placeholders requiring PADP validation of official titles. | Affects the system role permission assignments in `permissions.registry.ts`. |
| 8 | Age range eligibility criteria is not implemented. | Collecting date of birth requires documented operational need and lawful basis. Confirm before adding. |

---

## 18. Scope Exclusions

The following are explicitly outside Phase 7 scope and must not be implemented:

- Agricultural input management, input catalogues, inventory, stock management.
- Input applications, input allocation, input collection, input distribution.
- Brevo email integration (Phase 8).
- Advanced dashboard and reporting module (Phase 9).
- Cloudinary integration (Phase 10).
- Gemini AI and multilingual services (Phase 11).
- USSD integration (Phase 12).
- Farmer customer care ticketing (Phase 13).
- Frontend implementation.
