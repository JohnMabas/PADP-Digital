# PADP Digital — Authentication Architecture

This document describes the Phase 3 authentication implementation: how users are authenticated, how sessions are managed, and how to configure Google OAuth.

---

## 1. Authentication methods

| Method | Supported | Notes |
|---|---|---|
| Email + password | ✅ | For non-privileged staff accounts via `/api/v1/auth/register` |
| Google OAuth 2.0 | ✅ | Requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` |

---

## 2. Account creation restrictions

PADP Digital is an institutional platform. Not all accounts can be self-registered.

**Public registration (via `POST /api/v1/auth/register`):**

Only these non-privileged roles may self-register:
- `REGISTRATION_OFFICER`
- `CUSTOMER_CARE`
- `MONITORING_OFFICER`

**Privileged accounts — created by an administrator only:**

The following roles cannot be created through the public registration endpoint:
- `ADMIN`
- `PROGRAMME_MANAGER`
- `DEPARTMENT_HEAD`
- `ZONAL_PROGRAMME_MANAGER`
- `ZEO`, `ZPO`, `AEO`, `SMS`, `BES`, `BEA`, `VEA`

An administrator creates these accounts directly in the database (Phase 4 will add an admin user management API).

**Google OAuth new users:**

A user signing in with Google for the first time receives `REGISTRATION_OFFICER` role by default. An administrator must upgrade their role.

---

## 3. Session architecture

Sessions are stored in the PostgreSQL `sessions` table on Aiven. The browser receives only an opaque session token in an HTTP-only cookie.

### Session record

| Field | Purpose |
|---|---|
| `sessionToken` | Cryptographically random 128-character hex string (64 bytes) |
| `userId` | References the authenticated user |
| `ipAddress` | Recorded at login for audit purposes |
| `userAgent` | Recorded at login |
| `expiresAt` | Rolling — extended on every valid request |
| `revokedAt` | Set immediately on logout or admin revocation |

### Session TTL

Default: 24 hours (`SESSION_TTL=86400000`). Configurable via environment variable.

Sessions use rolling expiry: every valid request extends `expiresAt` by the TTL amount.

---

## 4. Cookie configuration

| Attribute | Value | Reason |
|---|---|---|
| `HttpOnly` | `true` | JavaScript cannot access the cookie |
| `Secure` | `true` in production | HTTPS only |
| `SameSite` | `lax` | CSRF protection for same-site requests |
| `Path` | `/` | Available to all backend routes |
| `Domain` | `COOKIE_DOMAIN` env var | Only set in production |
| `MaxAge` | `SESSION_TTL` ms | Matches server-side expiry |

The cookie never contains sensitive data — only the opaque session token.

**Do not store authentication state in `localStorage` or `sessionStorage`.**

---

## 5. Password security

- Hashed with `bcryptjs` at 12 rounds (cost factor).
- Plaintext passwords are never logged, returned in responses, or stored.
- Login uses a timing-safe comparison to prevent user enumeration via response timing.
- Failed logins return a generic error: `"Invalid email address or password."` — the message never reveals whether the email exists.

### Password requirements

- Minimum 8 characters
- Maximum 128 characters
- Must contain at least one uppercase letter, one lowercase letter and one number

---

## 6. Token security

**Email verification tokens:**
- 32 random bytes → 64-character hex plaintext
- Stored as SHA-256 hash in `email_verification_tokens`
- TTL: 24 hours
- Single-use: `usedAt` is set on first successful use

**Password reset tokens:**
- Same generation and storage pattern
- TTL: 1 hour
- Single-use: revokes all active sessions on successful reset

---

## 7. Google OAuth setup

### Environment variables required

```bash
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:3001/api/v1/auth/google/callback
```

### Google Cloud Console configuration

1. Go to: **Google Cloud Console → APIs & Services → Credentials**
2. Create an **OAuth 2.0 Client ID** (Web application type)
3. Add these **Authorised redirect URIs**:
   - Development: `http://localhost:3001/api/v1/auth/google/callback`
   - Production: `https://YOUR_BACKEND_DOMAIN/api/v1/auth/google/callback`
4. Copy the Client ID and Secret into your environment variables

### OAuth flow

```
Browser → GET /api/v1/auth/google
        → Redirect to Google consent screen
        → Google redirects to /api/v1/auth/google/callback
        → Backend validates profile, creates/finds user
        → Backend creates session, sets HTTP-only cookie
        → Browser redirected to FRONTEND_URL/dashboard
```

### Account linking policy

- If a Google email matches an existing account that was created with password auth and has **no** `googleId`, sign-in is **rejected**. The user must sign in with their password.
- Silent account merging is not performed. This prevents account takeover via email matching.

---

## 8. API endpoints

| Method | Path | Auth required | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | No | Register a non-privileged account |
| `POST` | `/api/v1/auth/login` | No | Sign in with email and password |
| `POST` | `/api/v1/auth/logout` | No (clears cookie) | Sign out |
| `GET` | `/api/v1/auth/me` | Yes | Current user profile |
| `GET` | `/api/v1/auth/google` | No | Initiate Google OAuth |
| `GET` | `/api/v1/auth/google/callback` | No | Google OAuth callback |
| `POST` | `/api/v1/auth/verify-email` | No | Verify email with token |
| `POST` | `/api/v1/auth/resend-verification` | No | Resend verification email |
| `POST` | `/api/v1/auth/forgot-password` | No | Request password reset |
| `POST` | `/api/v1/auth/reset-password` | No | Complete password reset |
| `GET` | `/api/v1/auth/sessions` | Yes | List own active sessions |
| `DELETE` | `/api/v1/auth/sessions/:sessionId` | Yes | Revoke a specific session |

---

## 9. Rate limiting

| Endpoint group | Limit |
|---|---|
| `POST /login` | 10 requests per 15 minutes per IP |
| `POST /register` | 5 requests per hour per IP |
| Verification and reset endpoints | 10 requests per hour per IP |

---

## 10. Email service

If `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` are set: emails are sent via Brevo.

If those variables are absent (default in development): the `DevEmailAdapter` logs the full email to the console. No external call is made. This means verification tokens are visible in the terminal during local development.

**Email delivery failures never abort the calling workflow.** Registration succeeds even if the verification email fails to send.

---

## 11. Frontend integration

The frontend must:

1. Send all API requests with `credentials: 'include'` so the browser attaches the session cookie.
2. Never read the session cookie from JavaScript — it is `HttpOnly`.
3. Check session state by calling `GET /api/v1/auth/me` on application load.
4. On receiving `401`, redirect the user to the login page.
5. Never store role or authentication state in `localStorage`.

```typescript
// All API calls from Next.js frontend must include:
fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/auth/me`, {
  credentials: 'include',
});
```

---

## 12. Testing authentication locally

```bash
# 1. Register a test account
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Password1","fullName":"Test User"}'

# 2. The dev email adapter will print the verification token to the console.
# Copy the token from the console output.

# 3. Verify the email
curl -X POST http://localhost:3001/api/v1/auth/verify-email \
  -H "Content-Type: application/json" \
  -d '{"token":"<token_from_console>"}'

# 4. Login and save the session cookie
curl -c cookies.txt -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Password1"}'

# 5. Access a protected endpoint
curl -b cookies.txt http://localhost:3001/api/v1/auth/me

# 6. Logout
curl -b cookies.txt -c cookies.txt -X POST http://localhost:3001/api/v1/auth/logout
```
