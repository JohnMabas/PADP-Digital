# USSD.md

> Phase 12 implementation reference — USSD Integration for Farmers Without Smartphones.

---

## 1. Module Overview

The USSD module (`src/modules/ussd/`) provides a secure USSD gateway for PADP Digital. It allows farmers to register, look up extension officers, and access agricultural information using any mobile phone — no internet or smartphone required.

### Module files

| File | Purpose |
|---|---|
| `ussd.provider.ts` | Provider-independent interface + Africa's Talking and Generic adapters |
| `ussd.session.service.ts` | PostgreSQL-backed session management |
| `ussd.menu.service.ts` | Menu text, navigation helpers, language mapping |
| `ussd.registration.service.ts` | Registration request CRUD and officer review workflow |
| `ussd.lookup.service.ts` | Farmer lookup, officer lookup, geography, advisories, analytics |
| `ussd.handler.ts` | Core request router — processes incoming USSD callbacks |
| `ussd.validation.ts` | Joi schemas for all USSD endpoints |
| `ussd.controller.ts` | HTTP controllers |
| `ussd.routes.ts` | Route definitions |

---

## 2. Database Changes

### Migration: `20261213120000_phase12_ussd`

**New enums (2):** `ussd_session_status`, `ussd_registration_status`

**New tables (4):**

| Table | Purpose |
|---|---|
| `ussd_sessions` | USSD session state (PostgreSQL-backed for Render restart safety) |
| `ussd_registration_requests` | Pending farmer registration requests from USSD |
| `ussd_registration_history` | Immutable status change history for registration requests |
| `ussd_request_logs` | Per-request processing log |

---

## 3. Environment Variables

```env
# Core USSD
USSD_ENABLED=false                        # Set true after provider is configured
USSD_PROVIDER=africas_talking             # or: generic
USSD_SERVICE_CODE=*384*001#               # Short code from provider
USSD_CALLBACK_SECRET=your_shared_secret   # Match in provider dashboard
USSD_CALLBACK_URL=https://api.padp.example.com/api/v1/ussd/callback
USSD_SESSION_TIMEOUT_SECONDS=180
USSD_MAX_REQUESTS_PER_SESSION=15
USSD_MAX_INPUT_LENGTH=160

# Africa's Talking (if using AT)
AT_API_KEY=your_at_api_key
AT_USERNAME=your_at_username
AT_SANDBOX=true                           # false in production
```

---

## 4. Provider-Independent Architecture

```
HTTP Request (from USSD provider)
        │
        ▼
ussd.routes.ts → ussdCallbackController
        │
        ├─ provider.verifyCallback()   ← authentication
        ├─ provider.parseRequest()     ← normalise to USSDInboundRequest
        └─ handleUSSDRequest()         ← core business logic (provider-independent)
                │
                ├─ getOrCreateSession()
                ├─ checkRateLimit()
                ├─ isDuplicateCallback()
                └─ routeMenuState()    ← navigation tree
                        │
                        ├─ registration flow
                        ├─ farmer lookup
                        ├─ officer lookup
                        ├─ advisory retrieval
                        └─ language selection
                │
                └─ provider.formatResponse()  ← CON/END text
```

**To add a new USSD provider:**
1. Implement `USSDProviderInterface` in `ussd.provider.ts`
2. Register it in the `getUSSDProvider()` factory switch statement
3. Set `USSD_PROVIDER=<name>` in environment
4. Document the provider's callback format and authentication method

---

## 5. Supported Providers

| Provider name | Status | Notes |
|---|---|---|
| `africas_talking` | Skeleton implemented | [REQUIRES CONFIGURATION] Set AT_API_KEY, AT_USERNAME |
| `generic` | Implemented | CON/END format with shared-secret header |
| `stub` | Auto-selected | Used when USSD_ENABLED=false (dev/test) |

**[REQUIRES PADP VALIDATION]** A USSD provider has not yet been selected. Africa's Talking is the most common Nigerian USSD aggregator. PADP must select, register a short code, and configure the provider before the system goes live.

---

## 6. Main Menu

```
Welcome to PADP Digital

1. Register as farmer
2. Farmer services
3. Find extension officer
4. Agricultural info
5. Change language
0. Exit
```

---

## 7. Farmer Registration Workflow

```
Farmer dials USSD short code
        │
        ▼
Selects "Register as farmer"
        │
        ▼
Enters full name
        │
        ▼
Selects zone from list
        │
        ▼
Enters main crop
        │
        ▼
Confirms submission
        │
        ▼
USSDRegistrationRequest created (status: PENDING_VERIFICATION)
Reference: PADP-REQ-XXXXXXXX returned to farmer
        │
        ▼
Authorised PADP officer reviews request via admin API
        │
        ├─ Approve → status: APPROVED, officer creates Farmer record via Phase 5 service
        └─ Reject  → status: REJECTED with reason
```

**Critical rule:** Registration requests NEVER automatically create a Farmer record. An authorised officer must review and approve. The existing Phase 5 farmer registry workflow is used for all farmer record creation.

---

## 8. Session Management

Sessions are stored in PostgreSQL (`ussd_sessions` table) rather than memory, so they survive Render instance restarts. Session expiry is configurable (`USSD_SESSION_TIMEOUT_SECONDS`, default 180 seconds). The request count per session is limited (`USSD_MAX_REQUESTS_PER_SESSION`, default 15) to prevent session abuse.

**Idempotency:** The last processed input is stored per session. If the provider re-delivers the same callback, the system returns the current menu state without re-processing.

---

## 9. API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/ussd/callback` | Provider secret | USSD provider callback |
| GET | `/api/v1/ussd/sessions` | `ussd.view_sessions` | List USSD sessions |
| GET | `/api/v1/ussd/registration-requests` | `ussd.view_registrations` | List registration requests |
| GET | `/api/v1/ussd/registration-requests/:id` | `ussd.view_registrations` | Get registration request |
| POST | `/api/v1/ussd/registration-requests/:id/approve` | `ussd.review_registration` | Approve request |
| POST | `/api/v1/ussd/registration-requests/:id/reject` | `ussd.review_registration` | Reject request |
| GET | `/api/v1/ussd/analytics` | `ussd.admin` | USSD analytics |

---

## 10. Permissions

| Code | Meaning |
|---|---|
| `ussd.view_sessions` | View USSD session records |
| `ussd.view_registrations` | View USSD registration requests |
| `ussd.review_registration` | Approve or reject registration requests |
| `ussd.admin` | Full USSD administration |

---

## 11. Provider Setup Steps (required before go-live)

1. Select a USSD provider (Africa's Talking recommended for Nigeria)
2. Register a USSD short code with the provider
3. Set `USSD_CALLBACK_URL` to the public Render API URL
4. Configure the callback secret in the provider dashboard and in `USSD_CALLBACK_SECRET`
5. Set `USSD_PROVIDER=africas_talking` (or appropriate provider name)
6. Set `USSD_ENABLED=true`
7. Test using the provider's sandbox environment
8. Set `AT_SANDBOX=false` for production

---

## 12. Assumptions Requiring PADP Validation

| # | Assumption |
|---|---|
| 1 | Africa's Talking is the preferred provider. PADP must confirm the selected provider. |
| 2 | USSD_SESSION_TIMEOUT_SECONDS=180 matches the typical 180-second provider limit. Confirm with the selected provider. |
| 3 | Phone number is used for farmer lookup. Confirm whether this is an approved identification method given shared-phone concerns. |
| 4 | The 5-language menu is a draft. Final language list must be approved by PADP. |
| 5 | The main crop field is optional. PADP must confirm minimum required registration fields for USSD. |
| 6 | Staff contact details shared via USSD (officer lookup) must comply with PADP's contact information sharing policy. |
