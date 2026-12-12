/**
 * src/modules/auth/auth.routes.ts
 *
 * Auth router — all routes mount under /api/v1/auth (registered in src/routes/index.ts).
 *
 * Route security summary:
 *  POST  /register              — public, register-rate-limited
 *  POST  /login                 — public, login-rate-limited
 *  POST  /logout                — public (cookie cleared even without valid session)
 *  GET   /me                    — requires authentication
 *  GET   /google                — public, initiates OAuth (disabled if not configured)
 *  GET   /google/callback       — public, OAuth callback
 *  POST  /verify-email          — public, verification-rate-limited
 *  POST  /resend-verification   — public, verification-rate-limited
 *  POST  /forgot-password       — public, verification-rate-limited
 *  POST  /reset-password        — public, verification-rate-limited
 *  GET   /sessions              — requires authentication
 *  DELETE /sessions/:sessionId  — requires authentication
 */

import { Router } from 'express';
import passport from 'passport';
import { validate } from '../../common/middleware/validate';
import { authenticate } from '../../common/middleware/authenticate';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  sessionIdParamSchema,
} from './auth.validation';
import {
  register,
  login,
  logout,
  getMe,
  googleCallback,
  googleOAuthUnavailable,
  verifyEmailHandler,
  resendVerificationHandler,
  forgotPassword,
  resetPasswordHandler,
  listSessions,
  revokeSessionById,
} from './auth.controller';
import {
  loginRateLimiter,
  registerRateLimiter,
  verificationRateLimiter,
} from './auth.ratelimit';
import { isGoogleOAuthConfigured } from './oauth.service';

export const authRouter = Router();

// ---------------------------------------------------------------------------
// Email / password authentication
// ---------------------------------------------------------------------------

authRouter.post(
  '/register',
  registerRateLimiter,
  validate(registerSchema, 'body'),
  register
);

authRouter.post(
  '/login',
  loginRateLimiter,
  validate(loginSchema, 'body'),
  login
);

authRouter.post('/logout', logout);

authRouter.get('/me', authenticate, getMe);

// ---------------------------------------------------------------------------
// Google OAuth
// ---------------------------------------------------------------------------

if (isGoogleOAuthConfigured()) {
  authRouter.get(
    '/google',
    passport.authenticate('google', {
      scope: ['openid', 'profile', 'email'],
      session: false,
    })
  );

  authRouter.get(
    '/google/callback',
    passport.authenticate('google', {
      session: false,
      failureRedirect: '/api/v1/auth/google/failed',
    }),
    googleCallback
  );
} else {
  // Provide clear error routes when OAuth is not configured
  authRouter.get('/google', googleOAuthUnavailable);
  authRouter.get('/google/callback', googleOAuthUnavailable);
}

// ---------------------------------------------------------------------------
// Email verification
// ---------------------------------------------------------------------------

authRouter.post(
  '/verify-email',
  verificationRateLimiter,
  validate(verifyEmailSchema, 'body'),
  verifyEmailHandler
);

authRouter.post(
  '/resend-verification',
  verificationRateLimiter,
  validate(resendVerificationSchema, 'body'),
  resendVerificationHandler
);

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

authRouter.post(
  '/forgot-password',
  verificationRateLimiter,
  validate(forgotPasswordSchema, 'body'),
  forgotPassword
);

authRouter.post(
  '/reset-password',
  verificationRateLimiter,
  validate(resetPasswordSchema, 'body'),
  resetPasswordHandler
);

// ---------------------------------------------------------------------------
// Session management
// ---------------------------------------------------------------------------

authRouter.get('/sessions', authenticate, listSessions);

authRouter.delete(
  '/sessions/:sessionId',
  authenticate,
  validate(sessionIdParamSchema, 'params'),
  revokeSessionById
);
