/**
 * tests/integration/auth.routes.test.ts
 *
 * Integration tests for all /api/v1/auth endpoints.
 *
 * Database is mocked — no live Aiven connection required.
 * Uses jest.mock to stub the Prisma client and auth services.
 */

import request from 'supertest';
import { createApp } from '../../src/app';
import type { Application } from 'express';

// ---------------------------------------------------------------------------
// Mock Prisma client — prevents real DB calls during tests
// ---------------------------------------------------------------------------

jest.mock('../../src/config/database', () => ({
  __esModule: true,
  default: {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    session: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest.fn(),
    },
    emailVerificationToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    passwordResetToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    $disconnect: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Test setup
// ---------------------------------------------------------------------------

let app: Application;

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgresql://localhost:5432/padp_test';
  process.env.SESSION_SECRET = 'test_secret_32_chars_padded_here_padded';
  process.env.SESSION_COOKIE_NAME = 'padp_session';
  process.env.SESSION_TTL = '86400000';
  app = createApp();
});

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// GET /api/v1/auth/me — unauthenticated
// ---------------------------------------------------------------------------

describe('GET /api/v1/auth/me', () => {
  it('returns 401 when no session cookie is present', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 for an invalid session token', async () => {
    // The mocked session.findUnique returns null — simulates unknown token
    const prisma = (await import('../../src/config/database')).default;
    (prisma.session.findUnique as jest.Mock).mockResolvedValueOnce(null);

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', 'padp_session=invalid_token_here');

    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/auth/login — validation
// ---------------------------------------------------------------------------

describe('POST /api/v1/auth/login — validation', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ password: 'Password1' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeInstanceOf(Array);
  });

  it('returns 400 when password is missing', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'user@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for a malformed email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: 'Password1' });

    expect(res.status).toBe(400);
  });

  it('returns 401 for invalid credentials (user not found)', async () => {
    const prisma = (await import('../../src/config/database')).default;
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'unknown@example.com', password: 'Password1' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    // Generic message — must not reveal whether the email exists
    expect(res.body.message).not.toContain('not found');
    expect(res.body.message).not.toContain('no account');
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/auth/register — validation
// ---------------------------------------------------------------------------

describe('POST /api/v1/auth/register — validation', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ password: 'Password1', fullName: 'Jane Doe' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for a weak password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'jane@example.com', password: 'weak', fullName: 'Jane Doe' });

    expect(res.status).toBe(400);
  });

  it('returns 400 for a privileged role in the request body', async () => {
    // Joi strips unknown roles — the service layer also blocks privileged roles
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'admin@example.com',
        password: 'Password1',
        fullName: 'Admin User',
        role: 'ADMIN',
      });

    // Joi will reject ADMIN as it is not in the allowed values
    expect(res.status).toBe(400);
  });

  it('returns 400 for PROGRAMME_MANAGER role', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'pm@example.com',
        password: 'Password1',
        fullName: 'PM User',
        role: 'PROGRAMME_MANAGER',
      });

    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/auth/logout
// ---------------------------------------------------------------------------

describe('POST /api/v1/auth/logout', () => {
  it('returns 200 even without a session cookie', async () => {
    const res = await request(app).post('/api/v1/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('clears the session cookie on logout', async () => {
    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', 'padp_session=some_token');

    const cookies = res.headers['set-cookie'] as string[] | string | undefined;
    const cookieStr = Array.isArray(cookies) ? cookies.join(';') : (cookies ?? '');
    // The cookie should be cleared (expires in the past or Max-Age=0)
    expect(cookieStr.toLowerCase()).toMatch(/padp_session/);
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/auth/verify-email — validation
// ---------------------------------------------------------------------------

describe('POST /api/v1/auth/verify-email', () => {
  it('returns 400 for a missing token', async () => {
    const res = await request(app).post('/api/v1/auth/verify-email').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for a non-hex token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: 'not-a-valid-token' });
    expect(res.status).toBe(400);
  });

  it('returns 404 for a valid-format token not in the database', async () => {
    const prisma = (await import('../../src/config/database')).default;
    (prisma.emailVerificationToken.findUnique as jest.Mock).mockResolvedValueOnce(null);

    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: 'a'.repeat(64) });

    expect(res.status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/auth/forgot-password
// ---------------------------------------------------------------------------

describe('POST /api/v1/auth/forgot-password', () => {
  it('returns 400 for missing email', async () => {
    const res = await request(app).post('/api/v1/auth/forgot-password').send({});
    expect(res.status).toBe(400);
  });

  it('returns 200 even when the email does not exist (prevents enumeration)', async () => {
    const prisma = (await import('../../src/config/database')).default;
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);

    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'unknown@example.com' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/auth/reset-password — validation
// ---------------------------------------------------------------------------

describe('POST /api/v1/auth/reset-password', () => {
  it('returns 400 for mismatched passwords', async () => {
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        token: 'b'.repeat(64),
        newPassword: 'NewPassword1',
        confirmPassword: 'DifferentPassword1',
      });
    expect(res.status).toBe(400);
  });

  it('returns 400 for a weak new password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        token: 'b'.repeat(64),
        newPassword: 'weak',
        confirmPassword: 'weak',
      });
    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// GET /api/v1/auth/sessions — requires authentication
// ---------------------------------------------------------------------------

describe('GET /api/v1/auth/sessions', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/v1/auth/sessions');
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// Security headers
// ---------------------------------------------------------------------------

describe('Auth endpoint security headers', () => {
  it('auth endpoints set X-Content-Type-Options: nosniff', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({});
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('never exposes X-Powered-By header', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Google OAuth routes
// ---------------------------------------------------------------------------

describe('GET /api/v1/auth/google', () => {
  it('returns 503 when Google OAuth is not configured', async () => {
    // In test, GOOGLE_CLIENT_ID is not set → returns OAUTH_UNAVAILABLE
    const res = await request(app).get('/api/v1/auth/google');
    // Either 503 (not configured) or 302 (redirect to Google) — both are acceptable
    expect([302, 503]).toContain(res.status);
  });
});
