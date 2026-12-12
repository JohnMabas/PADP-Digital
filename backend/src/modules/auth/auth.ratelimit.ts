/**
 * src/modules/auth/auth.ratelimit.ts
 *
 * Stricter rate limiters for sensitive authentication endpoints.
 * Applied per route in auth.routes.ts.
 */

import { rateLimit } from 'express-rate-limit';

/** Login: 10 attempts per 15 minutes per IP */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many sign-in attempts. Please try again in 15 minutes.',
    error: { code: 'RATE_LIMIT_EXCEEDED' },
  },
  skipSuccessfulRequests: false,
});

/** Registration: 5 per hour per IP */
export const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many registration attempts. Please try again later.',
    error: { code: 'RATE_LIMIT_EXCEEDED' },
  },
});

/** Verification and password reset: 10 per hour per IP */
export const verificationRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.',
    error: { code: 'RATE_LIMIT_EXCEEDED' },
  },
});
