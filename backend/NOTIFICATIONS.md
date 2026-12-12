# NOTIFICATIONS.md

> Phase 8 implementation reference — Notifications and Brevo Email Integration.

---

## 1. Module Overview

The notifications module (`src/modules/notifications/`) implements a reliable, event-driven notification system for PADP Digital. It handles in-app notifications for platform users and transactional email delivery through Brevo.

### Module files

| File | Purpose |
|---|---|
| `brevo.provider.ts` | Brevo API HTTP client, dev-safe mode, error classification |
| `email.templates.ts` | 22 professional email templates (HTML + plain text) |
| `email.renderer.ts` | Maps templateId strings to template functions |
| `email.delivery.service.ts` | Email outbox — queuing, retry scheduling, admin queries |
| `email.worker.ts` | Background worker — claims, sends, records, retries |
| `inapp.service.ts` | In-app notification CRUD with ownership enforcement |
| `preference.service.ts` | Per-user notification channel and category preferences |
| `webhook.service.ts` | Brevo webhook verification and idempotent event processing |
| `notification.service.ts` | Central orchestrator — event helpers for all modules |
| `notifications.validation.ts` | Joi schemas for all Phase 8 inputs |
| `notifications.controller.ts` | Thin HTTP controllers |
| `notifications.routes.ts` | Route definitions with RBAC middleware |

---

## 2. Architecture

```
Business Event (farmer verified, application approved, etc.)
         │
         ▼
notification.service.ts  ◄── called by all other modules
         │
         ├── inapp.service.ts   → creates Notification record
         │
         └── email.delivery.service.ts  → creates EmailDelivery record (PENDING)
                                                │
                                            (outbox)
                                                │
                                     email.worker.ts  (background process)
                                                │
                                     email.renderer.ts  → renders HTML + text
                                                │
                                     brevo.provider.ts  → Brevo API call
                                                │
                                     records attempt + result
```

**Key design rules:**
- Notifications are fire-and-forget — a notification failure never fails a business operation.
- Email is queued into the database inside the calling transaction (outbox pattern).
- The worker sends emails asynchronously — it runs as a separate process.
- Eligibility is never evaluated from notification events — notification service only reads resolved data.

---

## 3. Database Changes

### Migration: `20261212180000_phase8_notifications_email`

**New enumerations (3):** `notification_priority`, `notification_category`, `email_delivery_status`

**Altered tables:**

| Table | Columns added |
|---|---|
| `notifications` | `priority` (notification_priority, default NORMAL), `category` (notification_category, default SYSTEM), `action_url` TEXT, `expires_at` TIMESTAMP |

**New tables (4):**

| Table | Purpose |
|---|---|
| `notification_preferences` | Per-user in-app and email notification settings |
| `email_deliveries` | Outbox — one record per outbound email, with retry tracking |
| `email_delivery_attempts` | Immutable log of each send attempt (success or failure) |
| `email_provider_events` | Brevo webhook event log — idempotent, deduplication key |

**Applying the migration in production:**
```bash
npx prisma migrate deploy
```
This is safe — no existing data is modified. Only new columns (with defaults) and new tables are added.

---

## 4. Environment Variables

Add to `.env` (see `.env.example` for documentation):

```env
# Brevo API (Phase 8)
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=noreply@your-domain.com
BREVO_SENDER_NAME=PADP Digital
BREVO_REPLY_TO_EMAIL=helpdesk@your-domain.com
BREVO_API_BASE_URL=https://api.brevo.com/v3
BREVO_WEBHOOK_SECRET=your_webhook_shared_secret

# Email worker
EMAIL_MAX_RETRIES=3
EMAIL_RETRY_BASE_DELAY_MS=60000
EMAIL_RETRY_MAX_DELAY_MS=3600000
EMAIL_WORKER_INTERVAL_MS=30000
EMAIL_WORKER_BATCH_SIZE=20
EMAIL_WORKER_ENABLED=false   # true only on the worker process
```

**Development with no Brevo credentials:** The system automatically uses dev mode — emails are logged to the console and not sent. The API server starts normally.

**Production startup check:** `env.ts` reads all variables at startup. Missing required variables cause a clean fatal exit with a descriptive message.

---

## 5. Email Templates

22 templates are registered in `email.renderer.ts`:

| Template ID | Trigger |
|---|---|
| `email_verification` | User account email verification |
| `password_reset` | Password reset request |
| `welcome` | Account created |
| `account_security` | Security event (password change, suspicious login) |
| `farmer_verification_approved` | Farmer profile verified |
| `farmer_verification_rejected` | Farmer profile rejected or needs correction |
| `extension_visit_assignment` | Extension visit assigned to officer |
| `extension_visit_rescheduled` | Visit rescheduled |
| `follow_up_reminder` | Follow-up approaching scheduled date |
| `enquiry_assigned` | Farmer enquiry assigned to officer |
| `enquiry_responded` | Response recorded on an enquiry |
| `enquiry_resolved` | Enquiry resolved |
| `advisory_published` | Agricultural advisory published |
| `programme_approved` | Programme approved by reviewer |
| `programme_rejected` | Programme returned for revision |
| `application_confirmation` | Application received |
| `application_approved` | Application approved |
| `application_rejected` | Application not approved |
| `additional_info_request` | Additional information required for application |
| `beneficiary_verification` | Beneficiary verification decision |
| `programme_activity` | Programme activity scheduled |
| `general_admin` | General administrative notification |

All templates produce both `htmlBody` (full HTML layout) and `textBody` (plain text fallback). They use `escapeHtml()` on all user-supplied data to prevent XSS.

---

## 6. In-App Notification API

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/api/v1/notifications` | `notifications.view_own` | List own notifications (paginated) |
| GET | `/api/v1/notifications/unread-count` | `notifications.view_own` | Unread notification count |
| GET | `/api/v1/notifications/:id` | `notifications.view_own` | Get single notification |
| PATCH | `/api/v1/notifications/:id/read` | `notifications.mark_read` | Mark as read |
| PATCH | `/api/v1/notifications/read-all` | `notifications.mark_read` | Mark all as read |
| PATCH | `/api/v1/notifications/:id/archive` | `notifications.mark_read` | Archive |
| DELETE | `/api/v1/notifications/:id` | `notifications.mark_read` | Soft-delete (expires immediately) |
| GET | `/api/v1/notifications/preferences` | `notifications.manage_preferences` | Get preferences |
| PATCH | `/api/v1/notifications/preferences` | `notifications.manage_preferences` | Update preferences |

**Security:** Every read and write operation checks that the notification's `userId` matches the requesting user. IDOR attempts return `403`.

---

## 7. Admin Email Delivery API

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/api/v1/admin/email-deliveries` | `email_deliveries.view` | List deliveries with filters |
| GET | `/api/v1/admin/email-deliveries/:id` | `email_deliveries.view` | Get delivery + attempts |
| POST | `/api/v1/admin/email-deliveries/:id/retry` | `email_deliveries.retry` | Manual retry |

Filtered by: `status`, `templateId`, `userId`, `dateFrom`, `dateTo`.

**Important distinction:** A delivery status of `ACCEPTED` means Brevo accepted the message for processing. `DELIVERED` requires a webhook confirmation event. These statuses are never conflated.

---

## 8. Brevo Webhook

### Endpoint

```
POST /api/v1/webhooks/brevo
```

No `authenticate` middleware — this endpoint is called by Brevo's servers, not logged-in users.

### Authentication

Brevo does not natively sign webhook payloads with HMAC on all plan levels. PADP Digital supports optional shared-secret verification via the `X-Brevo-Webhook-Secret` or `X-Sib-Signature` header.

Configure in Brevo → Settings → Webhooks → Custom header value = same as `BREVO_WEBHOOK_SECRET`.

**[REQUIRES PADP VALIDATION]** Confirm the Brevo account plan level and whether custom header authentication is available. If not available, set `BREVO_WEBHOOK_SECRET=` (blank) in production only after restricting webhook IP addresses at the infrastructure level.

### Supported events

| Brevo event | Action |
|---|---|
| `delivered` | Status → DELIVERED |
| `click`, `open` | Status → DELIVERED |
| `hard_bounce`, `invalid_email`, `blocked` | Status → FAILED (permanent) |
| `soft_bounce`, `complaint` | Status → FAILED |

### Idempotency

Every event is stored in `email_provider_events` with a `deduplication_key = messageId|eventType|ts`. Duplicate webhook deliveries are silently ignored.

---

## 9. Retry Policy

| Setting | Default | Meaning |
|---|---|---|
| `EMAIL_MAX_RETRIES` | 3 | Maximum attempts before permanent failure |
| `EMAIL_RETRY_BASE_DELAY_MS` | 60,000 | 1 minute base delay |
| `EMAIL_RETRY_MAX_DELAY_MS` | 3,600,000 | Maximum 1 hour between retries |

**Exponential backoff formula:**
```
delay = min(base * 2^attempt, max) + random_jitter(0–5000ms)
```

**Permanent failures (not retried):**
- HTTP 400, 401, 403, 422 from Brevo
- Invalid email address
- Brevo `hard_bounce`, `invalid_email`, `blocked` webhook events
- Template render errors

**Temporary failures (retried):**
- Network timeouts
- HTTP 429 (rate limit)
- HTTP 5xx
- DNS errors

---

## 10. Worker Deployment

### Starting the API server (normal)

```bash
npm run start
# or in development:
npm run dev
```

The API server does **not** run the email worker. `EMAIL_WORKER_ENABLED` should be `false` on the API server.

### Starting the email worker

```bash
# Production (after build):
EMAIL_WORKER_ENABLED=true npm run worker:email

# Development:
EMAIL_WORKER_ENABLED=true npm run worker:email:dev
```

### Render deployment

Deploy two separate services on Render:

**API Server (Web Service):**
- Build command: `npm ci && npm run build && npx prisma migrate deploy`
- Start command: `npm run start`
- Environment: `EMAIL_WORKER_ENABLED=false`

**Email Worker (Background Worker):**
- Build command: `npm ci && npm run build`
- Start command: `EMAIL_WORKER_ENABLED=true npm run worker:email`
- No inbound port needed
- Same environment variables as the API server

Both services read from the same `DATABASE_URL` and share the `email_deliveries` table. The concurrency-safe `SELECT FOR UPDATE SKIP LOCKED` claim prevents duplicate sends even if multiple worker instances run.

**[REQUIRES PADP VALIDATION]** Confirm whether PADP's Render plan supports Background Worker services.

---

## 11. Notification Event Integration

The following existing services emit notifications after their business transactions commit:

| Service | Event | Notification type |
|---|---|---|
| `farmers.service.ts → verifyFarmer` | Farmer verified | `FARMER_VERIFIED` → email |
| `farmers.service.ts → verifyFarmer` | Farmer rejected/correction | `FARMER_VERIFICATION_REJECTED` → email |
| `programmes.service.ts → transitionProgrammeStatus` | Programme approved | `PROGRAMME_APPROVED` → email |
| `programmes.service.ts → transitionProgrammeStatus` | Programme rejected | `PROGRAMME_REJECTED` → email |
| `applications.service.ts → reviewApplication` | Application approved | `APPLICATION_APPROVED` → email |
| `applications.service.ts → reviewApplication` | Application rejected | `APPLICATION_REJECTED` → email |

All integrations use **fire-and-forget** (`void (async () => {...})()`). Notification failures are logged but do not propagate to the HTTP response.

Additional integration points (not yet wired — call `notification.service.ts` helpers):
- `enquiries.service.ts` → `notifyEnquiryAssigned`
- `activities.service.ts → createActivity` → `notifyFollowUpReminder`
- `auth.service.ts` → `notifyWelcome`, `notifyAccountSecurity`

---

## 12. Permissions

| Permission | Meaning |
|---|---|
| `notifications.view_own` | View own in-app notifications |
| `notifications.mark_read` | Mark own notifications read/archived |
| `notifications.manage_preferences` | Update own notification preferences |
| `notifications.view_all` | View any user's notifications (admin) |
| `notifications.manage` | Create institutional notifications |
| `notifications.admin` | Full notification administration |
| `email_deliveries.view` | View email delivery records |
| `email_deliveries.retry` | Trigger manual delivery retry |

---

## 13. Testing

```bash
# Run Phase 8 tests
npx jest --testPathPattern="notifications" --no-coverage

# Run all tests
npx jest --no-coverage
```

| File | Tests | Coverage |
|---|---|---|
| `tests/unit/notifications.test.ts` | 90 | Brevo provider, 22 templates, retry backoff, all Joi schemas, preference enforcement, webhook deduplication, ownership enforcement, idempotency keys, XSS safety, token leakage prevention |

---

## 14. Troubleshooting

**Emails not being sent:**
1. Check `EMAIL_WORKER_ENABLED=true` on the worker process.
2. Check `email_deliveries` table for PENDING records.
3. Check `email_delivery_attempts` for failure reasons.
4. Verify `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` are set.
5. Confirm the sender email is verified in Brevo → Senders & IPs.

**Webhook events not updating delivery status:**
1. Check Brevo → Webhooks → delivery logs.
2. Verify `BREVO_WEBHOOK_SECRET` matches what is configured in Brevo.
3. Check `email_provider_events` for the deduplication key.
4. Ensure the `provider_message_id` on `email_deliveries` matches Brevo's `message-id`.

**Stuck PROCESSING records:**
The worker automatically recovers stuck records (PROCESSING for > 5 minutes) on each poll cycle. Manual recovery: `UPDATE email_deliveries SET status = 'PENDING' WHERE status = 'PROCESSING'`.

---

## 15. Assumptions Requiring PADP Validation

| # | Assumption | Impact |
|---|---|---|
| 1 | Brevo does not natively sign webhooks with HMAC on standard plans. Shared-secret header is used instead. | If Brevo changes their webhook authentication method, `webhook.service.ts` must be updated. |
| 2 | ACCOUNT and SECURITY notification categories cannot be disabled by user preferences. | Confirm whether PADP policy allows users to opt out of security emails. |
| 3 | The email worker is deployed as a separate Render Background Worker service. | Confirm Render plan level supports this service type. |
| 4 | EMAIL_MAX_RETRIES=3 with exponential backoff is sufficient for PADP's reliability requirements. | Adjust based on observed delivery failure rates. |
| 5 | Farmer emails are only sent if `farmer.email` is populated. Most rural farmers may not have one. | Confirm farmer email collection policy and consent framework. |
