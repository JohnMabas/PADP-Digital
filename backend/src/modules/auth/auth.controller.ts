/**
 * src/modules/auth/auth.controller.ts
 *
 * Thin HTTP controllers for all auth endpoints.
 * Controllers never contain business logic — they call service functions
 * and return standardised responses.
 */

import type { Request, Response, NextFunction } from 'express';
import {
  registerUser,
  loginWithPassword,
  createSession,
  revokeSession,
  verifyEmail,
  resendVerification,
  initiatePasswordReset,
  resetPassword,
  findUserByEmail,
  findUserById,
  getUserSessions,
  writeAuthAudit,
  SESSION_TTL_MS,
} from './auth.service';
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from './email.service';
import { sendSuccess } from '../../common/responses/apiResponse';
import { AuthenticationError, BusinessRuleError } from '../../common/errors/AppError';
import { env } from '../../config/env';
import type { OAuthUserResult } from './oauth.service';
import type { StaffRole } from '@prisma/client';

// ---------------------------------------------------------------------------
// Cookie helpers
// ---------------------------------------------------------------------------

export const COOKIE_NAME = env.SESSION_COOKIE_NAME || 'padp_session';

function setSessionCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_TTL_MS,
    ...(env.isProduction && env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax' as const,
    path: '/',
  });
}

export function getSessionToken(req: Request): string | undefined {
  return req.cookies?.[COOKIE_NAME] as string | undefined;
}

// ---------------------------------------------------------------------------
// POST /api/v1/auth/register
// ---------------------------------------------------------------------------

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password, fullName, phoneNumber, role } = req.body as {
      email: string;
      password: string;
      fullName: string;
      phoneNumber?: string;
      role: string;
    };

    const { userId, verificationToken } = await registerUser({
      email,
      password,
      fullName,
      phoneNumber,
      role: role as StaffRole,
    });

    await sendVerificationEmail({ to: email, fullName, verificationToken });

    await writeAuthAudit({
      userId,
      action: 'USER_REGISTERED',
      description: `User registered with email ${email}`,
      ipAddress: req.ip,
    });

    sendSuccess(
      res,
      { userId },
      'Registration successful. Please check your email to verify your account.',
      201
    );
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// POST /api/v1/auth/login
// ---------------------------------------------------------------------------

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };

    const user = await loginWithPassword({ email, password });

    const session = await createSession({
      userId: user.id,
      ipAddress: req.ip,
      userAgent: ([] as string[]).concat(req.headers['user-agent'] ?? [])[0],
    });

    setSessionCookie(res, session.sessionToken);

    await writeAuthAudit({
      userId: user.id,
      action: 'USER_LOGIN',
      description: 'Password login',
      ipAddress: req.ip,
    });

    sendSuccess(
      res,
      {
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
        },
      },
      'Signed in successfully.'
    );
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// POST /api/v1/auth/logout
// ---------------------------------------------------------------------------

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = getSessionToken(req);

    if (token) {
      await revokeSession(token);

      if (req.user) {
        await writeAuthAudit({
          userId: req.user.id,
          action: 'USER_LOGOUT',
          ipAddress: req.ip,
        });
      }
    }

    clearSessionCookie(res);
    sendSuccess(res, null, 'Signed out successfully.');
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// GET /api/v1/auth/me
// ---------------------------------------------------------------------------

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AuthenticationError();
    }

    const user = await findUserById(req.user.id);

    if (!user) {
      throw new AuthenticationError('Account not found.');
    }

    sendSuccess(res, {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      profilePhotoUrl: user.profilePhotoUrl,
      role: req.user.role,
      status: req.user.status,
      isVerified: user.isVerified,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// GET /api/v1/auth/google/callback
// ---------------------------------------------------------------------------

export async function googleCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = req.user as unknown as OAuthUserResult | undefined;

    if (!result || !result._oauthSuccess) {
      const reason = result ? (result as { _oauthSuccess: false; _reason: string })._reason : 'Google authentication failed.';
      return void res.redirect(
        `${env.FRONTEND_URL}/login?error=${encodeURIComponent(reason)}`
      );
    }

    const successUser = result as { _oauthSuccess: true; _isNewUser: boolean } & Express.User;

    const session = await createSession({
      userId: successUser.id,
      ipAddress: req.ip,
      userAgent: ([] as string[]).concat(req.headers['user-agent'] ?? [])[0],
    });

    setSessionCookie(res, session.sessionToken);

    await writeAuthAudit({
      userId: successUser.id,
      action: successUser._isNewUser ? 'USER_REGISTERED_GOOGLE' : 'USER_LOGIN_GOOGLE',
      description: 'Google OAuth sign-in',
      ipAddress: req.ip,
    });

    res.redirect(`${env.FRONTEND_URL}/dashboard`);
  } catch (err) {
    next(err);
  }
}

export function googleOAuthUnavailable(_req: Request, res: Response): void {
  res.status(503).json({
    success: false,
    message: 'Google sign-in is not configured on this server.',
    error: { code: 'OAUTH_UNAVAILABLE' },
  });
}

// ---------------------------------------------------------------------------
// POST /api/v1/auth/verify-email
// ---------------------------------------------------------------------------

export async function verifyEmailHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token } = req.body as { token: string };
    await verifyEmail(token);
    sendSuccess(res, null, 'Email address verified successfully.');
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// POST /api/v1/auth/resend-verification
// ---------------------------------------------------------------------------

export async function resendVerificationHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const user = await findUserByEmail(email);

    if (user && !user.isVerified && user.deletedAt === null) {
      const token = await resendVerification(user.id);
      await sendVerificationEmail({ to: email, fullName: user.fullName, verificationToken: token });
    }

    sendSuccess(res, null, 'If this email is registered and unverified, a new verification link has been sent.');
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// POST /api/v1/auth/forgot-password
// ---------------------------------------------------------------------------

export async function forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const resetToken = await initiatePasswordReset(email);

    if (resetToken) {
      const user = await findUserByEmail(email);
      if (user) {
        await sendPasswordResetEmail({ to: email, fullName: user.fullName, resetToken });
      }
    }

    sendSuccess(res, null, 'If this email is registered, a password reset link has been sent.');
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// POST /api/v1/auth/reset-password
// ---------------------------------------------------------------------------

export async function resetPasswordHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, newPassword } = req.body as { token: string; newPassword: string };
    const userId = await resetPassword(token, newPassword);
    await writeAuthAudit({ userId, action: 'PASSWORD_RESET', ipAddress: req.ip });
    sendSuccess(res, null, 'Password reset successfully. Please sign in with your new password.');
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// GET /api/v1/auth/sessions
// ---------------------------------------------------------------------------

export async function listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AuthenticationError();
    const sessions = await getUserSessions(req.user.id);
    sendSuccess(res, { sessions });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/v1/auth/sessions/:sessionId
// ---------------------------------------------------------------------------

export async function revokeSessionById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AuthenticationError();

    const { sessionId } = req.params as { sessionId: string };

    const prisma = (await import('../../config/database')).default;
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      select: { userId: true, sessionToken: true, revokedAt: true },
    });

    if (!session || session.userId !== req.user.id) {
      throw new BusinessRuleError('Session not found or access denied.', 'SESSION_NOT_FOUND');
    }

    if (session.revokedAt !== null) {
      throw new BusinessRuleError('Session is already revoked.', 'SESSION_ALREADY_REVOKED');
    }

    await revokeSession(session.sessionToken);

    await writeAuthAudit({
      userId: req.user.id,
      action: 'SESSION_REVOKED',
      description: `Session ${sessionId} revoked`,
      ipAddress: req.ip,
    });

    sendSuccess(res, null, 'Session revoked.');
  } catch (err) {
    next(err);
  }
}
