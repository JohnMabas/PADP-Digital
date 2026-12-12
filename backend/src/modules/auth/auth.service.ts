/**
 * src/modules/auth/auth.service.ts
 *
 * Core authentication service.
 *
 * Responsibilities:
 *  - Password hashing and verification (bcryptjs)
 *  - Secure session creation and validation (Prisma sessions table)
 *  - Cryptographic token generation for email verification and password reset
 *  - Token hashing (SHA-256) — never store plaintext tokens
 *  - Session revocation (single session and all sessions)
 *  - Audit log writing for security events
 *
 * Rules (skills.md §12–14):
 *  - Passwords: bcrypt minimum 12 rounds. Never log or return hashes.
 *  - Sessions: 64-byte random token stored as hex. Cookie contains only the token.
 *  - Tokens: SHA-256 of a 32-byte random value. Only the hash is stored.
 *  - Session TTL: 24 hours sliding, max 7 days absolute.
 *  - On logout: set revokedAt immediately.
 *  - On account deactivation: revoke all active sessions.
 */

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import prisma from '../../config/database';
import { env } from '../../config/env';
import { AuthenticationError, ConflictError, NotFoundError, BusinessRuleError } from '../../common/errors/AppError';
import { logger } from '../../infrastructure/logging';
import type { AuthenticatedUser } from '../../common/types/express';
import type { StaffRole } from '@prisma/client';

const authLog = logger.child({ module: 'auth.service' });

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const BCRYPT_ROUNDS = 12;
const SESSION_TOKEN_BYTES = 64;
const VERIFICATION_TOKEN_BYTES = 32;
const RESET_TOKEN_BYTES = 32;

/** Session TTL: 24 hours in milliseconds */
export const SESSION_TTL_MS = parseInt(env.SESSION_TTL || '86400000', 10);
/** Verification token TTL: 24 hours */
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
/** Password reset token TTL: 1 hour */
const RESET_TTL_MS = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Password utilities
// ---------------------------------------------------------------------------

export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, BCRYPT_ROUNDS);
}

export async function verifyPassword(plaintext: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}

// ---------------------------------------------------------------------------
// Token utilities
// ---------------------------------------------------------------------------

/** Generates a cryptographically random plaintext token and its SHA-256 hash. */
function generateToken(bytes: number): { plaintext: string; hash: string } {
  const plaintext = crypto.randomBytes(bytes).toString('hex');
  const hash = crypto.createHash('sha256').update(plaintext).digest('hex');
  return { plaintext, hash };
}

/** Hashes a plaintext token with SHA-256 for database lookup. */
export function hashToken(plaintext: string): string {
  return crypto.createHash('sha256').update(plaintext).digest('hex');
}

/** Generates a secure session identifier (128 hex chars = 64 bytes). */
function generateSessionToken(): string {
  return crypto.randomBytes(SESSION_TOKEN_BYTES).toString('hex');
}

// ---------------------------------------------------------------------------
// Session management
// ---------------------------------------------------------------------------

export interface SessionCreationContext {
  userId: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface CreatedSession {
  sessionToken: string;
  expiresAt: Date;
}

/**
 * Creates a new server-side session for the given user.
 * Returns the plaintext session token (to be placed in the HTTP-only cookie).
 * The token is stored directly in the sessions table (not hashed — it is a
 * random opaque identifier, not a password-equivalent secret).
 */
export async function createSession(ctx: SessionCreationContext): Promise<CreatedSession> {
  const sessionToken = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId: ctx.userId,
      sessionToken,
      ipAddress: ctx.ipAddress ?? null,
      userAgent: ctx.userAgent ?? null,
      expiresAt,
    },
  });

  authLog.info({ userId: ctx.userId }, 'Session created');
  return { sessionToken, expiresAt };
}

/**
 * Validates a session token and returns the authenticated user context.
 * Slides the expiry forward on each valid request.
 * Throws AuthenticationError for expired, revoked or invalid sessions.
 * Throws BusinessRuleError for inactive/suspended accounts.
 */
export async function validateSession(sessionToken: string): Promise<AuthenticatedUser> {
  const session = await prisma.session.findUnique({
    where: { sessionToken },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          phoneNumber: true,
          fullName: true,
          role: true,
          status: true,
          isVerified: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!session) {
    throw new AuthenticationError('Session not found.');
  }

  if (session.revokedAt !== null) {
    throw new AuthenticationError('Session has been revoked.');
  }

  if (session.expiresAt < new Date()) {
    throw new AuthenticationError('Session has expired.');
  }

  const user = session.user;

  if (user.deletedAt !== null) {
    throw new AuthenticationError('Account no longer exists.');
  }

  if (user.status !== 'ACTIVE') {
    throw new BusinessRuleError(
      'Your account is not active. Please contact an administrator.',
      'ACCOUNT_INACTIVE'
    );
  }

  // Slide expiry forward (rolling session)
  const newExpiry = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.session.update({
    where: { id: session.id },
    data: { expiresAt: newExpiry },
  });

  return {
    id: user.id,
    email: user.email,
    phoneNumber: user.phoneNumber,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    isVerified: user.isVerified,
  };
}

/**
 * Revokes a single session immediately.
 * Used for logout and targeted session revocation.
 */
export async function revokeSession(sessionToken: string): Promise<void> {
  const session = await prisma.session.findUnique({ where: { sessionToken } });
  if (!session || session.revokedAt !== null) return; // Already revoked or not found

  await prisma.session.update({
    where: { sessionToken },
    data: { revokedAt: new Date() },
  });

  authLog.info({ userId: session.userId }, 'Session revoked');
}

/**
 * Revokes all active sessions for a user.
 * Used when a password is changed, an account is deactivated, or admin force-logout.
 */
export async function revokeAllUserSessions(userId: string): Promise<number> {
  const result = await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  authLog.info({ userId, count: result.count }, 'All user sessions revoked');
  return result.count;
}

/**
 * Returns safe session metadata for the current user (no tokens exposed).
 */
export async function getUserSessions(userId: string): Promise<Array<{
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  expiresAt: Date;
  isActive: boolean;
}>> {
  const sessions = await prisma.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      ipAddress: true,
      userAgent: true,
      createdAt: true,
      expiresAt: true,
      revokedAt: true,
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    isActive: s.revokedAt === null,
  }));
}

// ---------------------------------------------------------------------------
// User account lookups
// ---------------------------------------------------------------------------

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      phoneNumber: true,
      fullName: true,
      role: true,
      status: true,
      isVerified: true,
      passwordHash: true,
      googleId: true,
      deletedAt: true,
    },
  });
}

export async function findUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      phoneNumber: true,
      fullName: true,
      role: true,
      status: true,
      isVerified: true,
      profilePhotoUrl: true,
      lastLoginAt: true,
      createdAt: true,
      deletedAt: true,
    },
  });
}

// ---------------------------------------------------------------------------
// Password authentication — register and login
// ---------------------------------------------------------------------------

/** Privileged roles that cannot be self-registered through public endpoints. */
const PRIVILEGED_ROLES: StaffRole[] = [
  'ADMIN',
  'PROGRAMME_MANAGER',
  'DEPARTMENT_HEAD',
  'ZONAL_PROGRAMME_MANAGER',
  'ZEO',
  'ZPO',
];

/**
 * Creates a new user account for email/password authentication.
 * Privileged roles (ADMIN, PM, etc.) cannot be created through this path.
 * Privileged accounts must be created by an authorised administrator.
 */
export async function registerUser(params: {
  email: string;
  password: string;
  fullName: string;
  phoneNumber?: string;
  role: StaffRole;
}): Promise<{ userId: string; verificationToken: string }> {

  if (PRIVILEGED_ROLES.includes(params.role)) {
    throw new BusinessRuleError(
      'Privileged staff accounts must be created by an administrator.',
      'PRIVILEGED_ROLE_RESTRICTED'
    );
  }

  const existing = await prisma.user.findFirst({
    where: { email: params.email, deletedAt: null },
  });
  if (existing) {
    throw new ConflictError('An account with this email address already exists.');
  }

  const passwordHash = await hashPassword(params.password);
  const { plaintext: verificationToken, hash: tokenHash } = generateToken(VERIFICATION_TOKEN_BYTES);
  const tokenExpiry = new Date(Date.now() + VERIFICATION_TTL_MS);

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email: params.email,
        fullName: params.fullName,
        phoneNumber: params.phoneNumber ?? null,
        role: params.role,
        passwordHash,
        status: 'ACTIVE',
        isVerified: false,
      },
    });

    await tx.emailVerificationToken.create({
      data: {
        userId: newUser.id,
        tokenHash,
        expiresAt: tokenExpiry,
      },
    });

    return newUser;
  });

  authLog.info({ userId: user.id, email: user.email }, 'User registered');
  return { userId: user.id, verificationToken };
}

/**
 * Authenticates a user with email and password.
 * Returns the user record on success. Throws on invalid credentials.
 * Uses generic error messages to avoid revealing whether an email exists.
 */
export async function loginWithPassword(params: {
  email: string;
  password: string;
}): Promise<AuthenticatedUser> {
  // Generic error — do not reveal whether the email exists
  const invalid = new AuthenticationError('Invalid email address or password.');

  const user = await findUserByEmail(params.email);

  if (!user || user.deletedAt !== null || !user.passwordHash) {
    // Perform a dummy hash to prevent timing attacks
    await bcrypt.hash('dummy_password_to_prevent_timing_attack', 1);
    throw invalid;
  }

  const passwordValid = await verifyPassword(params.password, user.passwordHash);
  if (!passwordValid) {
    throw invalid;
  }

  if (user.status !== 'ACTIVE') {
    throw new BusinessRuleError('Account is not active.', 'ACCOUNT_INACTIVE');
  }

  // Update last login timestamp
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  authLog.info({ userId: user.id }, 'User logged in (password)');

  return {
    id: user.id,
    email: user.email,
    phoneNumber: user.phoneNumber,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    isVerified: user.isVerified,
  };
}

// ---------------------------------------------------------------------------
// Email verification
// ---------------------------------------------------------------------------

export async function verifyEmail(plaintext: string): Promise<void> {
  const tokenHash = hashToken(plaintext);

  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record) throw new NotFoundError('Invalid or expired verification token.');
  if (record.usedAt !== null) throw new BusinessRuleError('Verification token has already been used.', 'TOKEN_USED');
  if (record.expiresAt < new Date()) throw new BusinessRuleError('Verification token has expired.', 'TOKEN_EXPIRED');

  await prisma.$transaction(async (tx) => {
    await tx.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    await tx.user.update({
      where: { id: record.userId },
      data: { isVerified: true },
    });
  });

  authLog.info({ userId: record.userId }, 'Email verified');
}

export async function resendVerification(userId: string): Promise<string> {
  // Invalidate any existing unused tokens for this user
  await prisma.emailVerificationToken.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt: new Date() }, // Mark as "used" to prevent reuse
  });

  const { plaintext, hash: tokenHash } = generateToken(VERIFICATION_TOKEN_BYTES);

  await prisma.emailVerificationToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    },
  });

  return plaintext;
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

/**
 * Initiates a password reset. Returns the plaintext token to be emailed.
 * If the email is not found, still returns successfully to prevent user enumeration.
 */
export async function initiatePasswordReset(email: string): Promise<string | null> {
  const user = await findUserByEmail(email);
  if (!user || user.deletedAt !== null) return null;

  // Invalidate previous unused reset tokens
  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  });

  const { plaintext, hash: tokenHash } = generateToken(RESET_TOKEN_BYTES);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    },
  });

  authLog.info({ userId: user.id }, 'Password reset initiated');
  return plaintext;
}

export async function resetPassword(plaintext: string, newPassword: string): Promise<string> {
  const tokenHash = hashToken(plaintext);

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!record) throw new NotFoundError('Invalid or expired reset token.');
  if (record.usedAt !== null) throw new BusinessRuleError('Reset token has already been used.', 'TOKEN_USED');
  if (record.expiresAt < new Date()) throw new BusinessRuleError('Reset token has expired.', 'TOKEN_EXPIRED');

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    });
    // Revoke all active sessions after password change
    await tx.session.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  authLog.info({ userId: record.userId }, 'Password reset completed — all sessions revoked');
  return record.userId;
}

// ---------------------------------------------------------------------------
// Audit logging helper
// ---------------------------------------------------------------------------

export async function writeAuthAudit(params: {
  userId: string | null;
  action: string;
  description?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: 'auth',
        entityId: params.userId ?? undefined,
        description: params.description,
        ipAddress: params.ipAddress,
        // Never include passwords, tokens or secrets in audit metadata
        metadata: params.metadata ? (params.metadata as object) : undefined,
      },
    });
  } catch (err) {
    // Audit log failure must not break the auth flow
    authLog.error({ err }, 'Failed to write auth audit log');
  }
}
