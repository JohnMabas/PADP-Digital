/**
 * src/modules/auth/auth.validation.ts
 *
 * Joi validation schemas for all auth endpoints.
 * All schemas use abortEarly:false, stripUnknown:true (via the validate middleware).
 */

import Joi from 'joi';

// ---------------------------------------------------------------------------
// Reusable field definitions
// ---------------------------------------------------------------------------

const email = Joi.string().email({ tlds: { allow: false } }).lowercase().trim().max(255);
const password = Joi.string()
  .min(8)
  .max(128)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
  .messages({
    'string.pattern.base':
      'Password must contain at least one uppercase letter, one lowercase letter and one number.',
    'string.min': 'Password must be at least 8 characters.',
  });
const fullName = Joi.string().trim().min(2).max(100);
const phoneNumber = Joi.string()
  .trim()
  .pattern(/^\+?[0-9\s\-()]{7,20}$/)
  .messages({ 'string.pattern.base': 'Phone number format is not valid.' });

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

/** POST /api/v1/auth/register */
export const registerSchema = Joi.object({
  email: email.required(),
  password: password.required(),
  fullName: fullName.required(),
  phoneNumber: phoneNumber.optional(),
  /**
   * Only non-privileged roles may be self-registered.
   * The service layer enforces the actual restriction.
   * We allow REGISTRATION_OFFICER and CUSTOMER_CARE through the public endpoint.
   */
  role: Joi.string()
    .valid('REGISTRATION_OFFICER', 'CUSTOMER_CARE', 'MONITORING_OFFICER')
    .default('REGISTRATION_OFFICER'),
});

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

/** POST /api/v1/auth/login */
export const loginSchema = Joi.object({
  email: email.required(),
  password: Joi.string().required().max(128),
});

// ---------------------------------------------------------------------------
// Email verification
// ---------------------------------------------------------------------------

/** POST /api/v1/auth/verify-email */
export const verifyEmailSchema = Joi.object({
  token: Joi.string().hex().length(64).required().messages({
    'string.hex': 'Invalid verification token.',
    'string.length': 'Invalid verification token.',
  }),
});

/** POST /api/v1/auth/resend-verification */
export const resendVerificationSchema = Joi.object({
  email: email.required(),
});

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

/** POST /api/v1/auth/forgot-password */
export const forgotPasswordSchema = Joi.object({
  email: email.required(),
});

/** POST /api/v1/auth/reset-password */
export const resetPasswordSchema = Joi.object({
  token: Joi.string().hex().length(64).required(),
  newPassword: password.required(),
  confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required().messages({
    'any.only': 'Passwords do not match.',
  }),
});

// ---------------------------------------------------------------------------
// Session management
// ---------------------------------------------------------------------------

/** DELETE /api/v1/auth/sessions/:sessionId */
export const sessionIdParamSchema = Joi.object({
  sessionId: Joi.string().uuid({ version: 'uuidv4' }).required(),
});
