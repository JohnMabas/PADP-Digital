/**
 * tests/integration/rbac.routes.test.ts
 *
 * Integration tests for RBAC endpoints and authorization middleware.
 * Uses mocked Prisma — no live database required.
 */

import request from 'supertest';
import { createApp } from '../../src/app';
import type { Application } from 'express';

// ---------------------------------------------------------------------------
// Mock Prisma
// ---------------------------------------------------------------------------

jest.mock('../../src/config/database', () => ({
  __esModule: true,
  default: {
    user: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    session: { findUnique: jest.fn(), update: jest.fn(), create: jest.fn(), findMany: jest.fn() },
    userRole: { findMany: jest.fn(), findUnique: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
    role: { findMany: jest.fn(), findUnique: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    permission: { findMany: jest.fn(), findUnique: jest.fn(), count: jest.fn() },
    rolePermission: { findUnique: jest.fn(), create: jest.fn(), delete: jest.fn() },
    staffAssignment: { findFirst: jest.fn() },
    auditLog: { create: jest.fn() },
    emailVerificationToken: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    passwordResetToken: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    $disconnect: jest.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let app: Application;

const VALID_SESSION_TOKEN = 'a'.repeat(128);
const ADMIN_USER = {
  id: 'admin-user-id',
  email: 'admin@test.local',
  phoneNumber: null,
  fullName: 'Admin User',
  role: 'ADMIN' as const,
  status: 'ACTIVE' as const,
  isVerified: true,
  deletedAt: null,
};

async function mockSessionAndPermissions(
  permCodes: string[],
  roleCodes: string[] = ['SUPER_ADMIN']
): Promise<void> {
  const prisma = (await import('../../src/config/database')).default;

  // Session lookup
  (prisma.session.findUnique as jest.Mock).mockResolvedValue({
    id: 'sess-1',
    userId: ADMIN_USER.id,
    sessionToken: VALID_SESSION_TOKEN,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 86400000),
    user: ADMIN_USER,
  });

  // User lookup for scope resolution
  (prisma.user.findUnique as jest.Mock).mockResolvedValue(ADMIN_USER);
  (prisma.user.update as jest.Mock).mockResolvedValue(ADMIN_USER);

  // Staff assignment (institution-wide for ADMIN)
  (prisma.staffAssignment.findFirst as jest.Mock).mockResolvedValue(null);

  // UserRole permissions
  (prisma.userRole.findMany as jest.Mock).mockResolvedValue(
    roleCodes.map((code) => ({
      id: `ur-${code}`,
      userId: ADMIN_USER.id,
      roleId: `role-${code}`,
      isActive: true,
      revokedAt: null,
      expiresAt: null,
      role: {
        id: `role-${code}`,
        code,
        name: code,
        isActive: true,
        rolePermissions: permCodes.map((pc) => ({
          permission: { id: `perm-${pc}`, code: pc, name: pc, module: pc.split('.')[0], action: pc.split('.')[1] },
        })),
      },
    }))
  );
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgresql://localhost:5432/padp_test';
  process.env.SESSION_SECRET = 'test_secret_32chars_padded_padded';
  process.env.SESSION_COOKIE_NAME = 'padp_session';
  process.env.SESSION_TTL = '86400000';
  app = createApp();
});

beforeEach(() => jest.clearAllMocks());

// ---------------------------------------------------------------------------
// GET /api/v1/rbac/my-permissions
// ---------------------------------------------------------------------------

describe('GET /api/v1/rbac/my-permissions', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/v1/rbac/my-permissions');
    expect(res.status).toBe(401);
  });

  it('returns permissions for an authenticated user with roles', async () => {
    await mockSessionAndPermissions(['farmers.view', 'system.manage_roles']);

    const res = await request(app)
      .get('/api/v1/rbac/my-permissions')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.permissions).toContain('farmers.view');
  });

  it('returns empty permissions for a user with no roles', async () => {
    const prisma = (await import('../../src/config/database')).default;
    (prisma.session.findUnique as jest.Mock).mockResolvedValue({
      id: 'sess-1', userId: ADMIN_USER.id, sessionToken: VALID_SESSION_TOKEN,
      revokedAt: null, expiresAt: new Date(Date.now() + 86400000), user: ADMIN_USER,
    });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(ADMIN_USER);
    (prisma.staffAssignment.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.userRole.findMany as jest.Mock).mockResolvedValue([]);

    const res = await request(app)
      .get('/api/v1/rbac/my-permissions')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`);

    expect(res.status).toBe(200);
    expect(res.body.data.permissions).toEqual([]);
    expect(res.body.data.roles).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Permission enforcement — requirePermission middleware
// ---------------------------------------------------------------------------

describe('requirePermission middleware', () => {
  it('returns 403 when user lacks the required permission', async () => {
    // User has farmers.view but NOT system.manage_roles
    await mockSessionAndPermissions(['farmers.view']);

    const res = await request(app)
      .get('/api/v1/rbac/roles')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows access when user has the required permission', async () => {
    await mockSessionAndPermissions(['system.manage_roles']);
    const prisma = (await import('../../src/config/database')).default;
    (prisma.role.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.role.count as jest.Mock).mockResolvedValue(0);

    const res = await request(app)
      .get('/api/v1/rbac/roles')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`);

    expect(res.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/v1/rbac/roles
// ---------------------------------------------------------------------------

describe('GET /api/v1/rbac/roles', () => {
  it('returns 401 without a session', async () => {
    const res = await request(app).get('/api/v1/rbac/roles');
    expect(res.status).toBe(401);
  });

  it('returns paginated role list', async () => {
    await mockSessionAndPermissions(['system.manage_roles']);
    const prisma = (await import('../../src/config/database')).default;

    const mockRoles = [{
      id: 'role-1', name: 'Super Admin', code: 'SUPER_ADMIN',
      description: null, isSystem: true, isActive: true,
      createdAt: new Date(), updatedAt: new Date(),
      _count: { rolePermissions: 36, userRoles: 1 },
    }];

    (prisma.role.findMany as jest.Mock).mockResolvedValue(mockRoles);
    (prisma.role.count as jest.Mock).mockResolvedValue(1);

    const res = await request(app)
      .get('/api/v1/rbac/roles')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`);

    expect(res.status).toBe(200);
    expect(res.body.data.roles).toHaveLength(1);
    expect(res.body.data.roles[0].code).toBe('SUPER_ADMIN');
  });
});

// ---------------------------------------------------------------------------
// POST /api/v1/rbac/roles — validation
// ---------------------------------------------------------------------------

describe('POST /api/v1/rbac/roles — validation', () => {
  it('returns 400 for missing role name', async () => {
    await mockSessionAndPermissions(['system.manage_roles']);

    const res = await request(app)
      .post('/api/v1/rbac/roles')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`)
      .send({ code: 'TEST_ROLE' }); // missing name

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for a role code with invalid characters', async () => {
    await mockSessionAndPermissions(['system.manage_roles']);

    const res = await request(app)
      .post('/api/v1/rbac/roles')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`)
      .send({ name: 'Test Role', code: 'invalid code with spaces' });

    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// User-role assignment — privilege escalation prevention
// ---------------------------------------------------------------------------

describe('POST /api/v1/rbac/user-roles — privilege escalation', () => {
  it('returns 400 for a missing userId', async () => {
    await mockSessionAndPermissions(['users.assign_role']);

    const res = await request(app)
      .post('/api/v1/rbac/user-roles')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`)
      .send({ roleId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11' }); // missing userId

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 403 when user lacks users.assign_role permission', async () => {
    await mockSessionAndPermissions(['farmers.view']); // wrong permission

    const res = await request(app)
      .post('/api/v1/rbac/user-roles')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`)
      .send({
        userId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        roleId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      });

    expect(res.status).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// Security headers on RBAC routes
// ---------------------------------------------------------------------------

describe('Security headers', () => {
  it('RBAC endpoints include X-Content-Type-Options header', async () => {
    const res = await request(app).get('/api/v1/rbac/roles');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

// ---------------------------------------------------------------------------
// Inactive account blocked
// ---------------------------------------------------------------------------

describe('Inactive account access', () => {
  it('returns 4xx when account is INACTIVE even with a valid session', async () => {
    const prisma = (await import('../../src/config/database')).default;

    (prisma.session.findUnique as jest.Mock).mockResolvedValue({
      id: 'sess-1', userId: 'user-inactive',
      sessionToken: VALID_SESSION_TOKEN, revokedAt: null,
      expiresAt: new Date(Date.now() + 86400000),
      user: { ...ADMIN_USER, status: 'INACTIVE' },
    });

    const res = await request(app)
      .get('/api/v1/rbac/my-permissions')
      .set('Cookie', `padp_session=${VALID_SESSION_TOKEN}`);

    // validateSession throws BusinessRuleError(422) for inactive accounts;
    // the error handler maps this correctly — the account is blocked either way
    expect([403, 422]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });
});
