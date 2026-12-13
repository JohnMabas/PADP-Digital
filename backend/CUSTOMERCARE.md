# CUSTOMERCARE.md

> Phase 13 implementation reference — Farmer Customer Care System.

---

## 1. Module Overview

The customer care module (`src/modules/customercare/`) provides a complete ticket management system for PADP Digital. It handles farmer complaints, questions, feedback, and support requests across all submission channels.

### Module files

| File | Purpose |
|---|---|
| `cc.ref.ts` | Ticket reference generator (PADP-TKT-XXXXXXXX) |
| `cc.ticket.service.ts` | Ticket CRUD, status transitions, assignment, escalation, resolution |
| `cc.services.ts` | Messages, categories, SLA configs, attachments, analytics |
| `cc.validation.ts` | Joi schemas for all inputs |
| `cc.controller.ts` | HTTP controllers |
| `cc.routes.ts` | Route definitions with RBAC and validation middleware |

---

## 2. Database Changes

### Migration: `20261213130000_phase13_customer_care`

**Extended enums:**
- `ticket_status` — added WAITING_FOR_FARMER, WAITING_FOR_DEPARTMENT, REOPENED
- `ticket_channel` — added WEB, EMAIL, ADMIN_CREATED, STAFF_ASSISTED

**New enums (2):** `ticket_message_type`, `escalation_status`

**Extended `support_tickets` table:** categoryId, departmentId, zoneId, unregisteredName, unregisteredPhone, unregisteredLocation, resolutionSummary, resolvedById, reopenedAt, reopenedById, reopenCount, relatedEnquiryId

**New tables (6):**

| Table | Purpose |
|---|---|
| `customer_care_categories` | Configurable ticket categories (pre-seeded with 10 defaults) |
| `customer_care_messages` | Ticket messages (farmer-facing vs internal notes) |
| `customer_care_status_history` | Immutable status change log |
| `customer_care_assignment_history` | Immutable assignment change log |
| `customer_care_escalations` | Escalation records per ticket |
| `customer_care_attachments` | Cloudinary attachment metadata |
| `customer_care_sla_configs` | Configurable SLA targets by priority/category |

---

## 3. Ticket Lifecycle

```
OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED
  │        │           │              │
  │        ├── WAITING_FOR_FARMER     └── REOPENED → ASSIGNED/IN_PROGRESS
  │        ├── WAITING_FOR_DEPARTMENT
  │        └── ESCALATED ←────────────────────────┐
  │                │                               │
  └── ESCALATED ───┴── IN_PROGRESS ───────────────┘
```

**Rules enforced on backend:**
- Status transitions are validated against `VALID_TRANSITIONS` table
- Arbitrary status changes are rejected with 422
- Every status change is recorded in `customer_care_status_history`
- Resolved tickets require a `resolutionSummary`

---

## 4. Submission Channels

| Channel | Description |
|---|---|
| `STAFF_ASSISTED` | Officer records on behalf of farmer (default) |
| `USSD` | Submitted via Phase 12 USSD integration |
| `IN_APP` | Submitted through the web application |
| `WEB` | Submitted via web form |
| `EMAIL` | Submitted via email (officer records it) |
| `PHONE` | Submitted by phone call (officer records it) |
| `IN_PERSON` | Submitted in person |
| `ADMIN_CREATED` | Created administratively |

---

## 5. Farmer Identification

**Registered farmers:** Ticket linked to existing `Farmer` record via `farmerId`.

**Unregistered individuals:** Officer captures `unregisteredName`, `unregisteredPhone`, and `unregisteredLocation`. The person is **not** automatically created as a verified Farmer. An authorised officer must separately complete the Phase 5 farmer registration workflow if registration is needed.

---

## 6. Internal Notes Privacy

Messages with `messageType = STAFF_INTERNAL_NOTE` are never returned to farmer-facing endpoints. The `getMessages()` service filters them based on the `includeInternal` flag, which is set only for users holding `support.view_internal` permission.

---

## 7. API Endpoints

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/customer-care/tickets` | `support.create` | Create ticket |
| GET | `/api/v1/customer-care/tickets` | `support.view` | List tickets |
| GET | `/api/v1/customer-care/tickets/:id` | `support.view` | Get ticket |
| POST | `/api/v1/customer-care/tickets/:id/assign` | `support.assign` | Assign ticket |
| POST | `/api/v1/customer-care/tickets/:id/escalate` | `support.escalate` | Escalate ticket |
| POST | `/api/v1/customer-care/tickets/:id/resolve` | `support.resolve` | Resolve ticket |
| POST | `/api/v1/customer-care/tickets/:id/close` | `support.close` | Close ticket |
| POST | `/api/v1/customer-care/tickets/:id/reopen` | `support.reopen` | Reopen ticket |
| GET/POST | `/api/v1/customer-care/tickets/:id/messages` | `support.view/respond` | Messages |
| POST/GET/DELETE | `/api/v1/customer-care/tickets/:id/attachments` | `support.attach/view` | Attachments |
| GET/POST/PATCH | `/api/v1/customer-care/categories` | `support.view/manage_config` | Categories |
| GET/POST/PATCH | `/api/v1/customer-care/configuration/sla` | `support.manage_config` | SLA config |
| GET | `/api/v1/customer-care/dashboard/overview` | `support.analytics` | Dashboard |
| GET | `/api/v1/customer-care/dashboard/workload` | `support.analytics` | Workload |
| GET | `/api/v1/customer-care/reports/tickets` | `support.analytics` | Ticket report |

---

## 8. Permissions

| Code | Meaning |
|---|---|
| `support.view` | View assigned tickets |
| `support.view_all` | View all tickets institution-wide |
| `support.view_internal` | View internal staff notes |
| `support.create` | Create tickets |
| `support.assign` | Assign and reassign tickets |
| `support.respond` | Add messages to tickets |
| `support.escalate` | Escalate tickets |
| `support.resolve` | Resolve tickets |
| `support.close` | Close tickets |
| `support.reopen` | Reopen resolved/closed tickets |
| `support.attach` | Upload/delete attachments |
| `support.manage_config` | Manage categories and SLA configs |
| `support.analytics` | View dashboard and reports |

---

## 9. SLA Configuration

SLA targets are configurable, not hardcoded. Administrators create `CustomerCareSLAConfig` records per priority or category. **[REQUIRES PADP VALIDATION]** Official response and resolution targets must be approved by PADP before they are displayed as performance benchmarks.

---

## 10. Assumptions Requiring PADP Validation

| # | Assumption |
|---|---|
| 1 | 10 default ticket categories are working placeholders. PADP must confirm official categories. |
| 2 | SLA response/resolution targets are configurable. PADP must set approved values. |
| 3 | A resolved ticket can be reopened by any user with `support.reopen`. Confirm whether a stricter policy is needed. |
| 4 | Staff contact lookup in extension officer referral uses existing StaffAssignment records — confirm if customer care officers and extension officers use the same assignment model. |
| 5 | USSD customer care submission is supported through Phase 12 architecture — PADP must confirm whether USSD short message length is sufficient for a useful ticket submission flow. |
