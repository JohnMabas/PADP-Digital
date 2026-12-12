/**
 * tests/unit/auth.validation.test.ts
 *
 * Unit tests for all Joi validation schemas used in auth endpoints.
 */

import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../../src/modules/auth/auth.validation';

// ---------------------------------------------------------------------------
// Registration schema
// ---------------------------------------------------------------------------

describe('registerSchema', () => {
  const valid = {
    email: 'officer@test.example.com',
    password: 'Password1',
    fullName: 'Jane Doe',
    role: 'REGISTRATION_OFFICER',
  };

  it('accepts valid registration data', () => {
    const { error } = registerSchema.validate(valid);
    expect(error).toBeUndefined();
  });

  it('rejects missing email', () => {
    const { error } = registerSchema.validate({ ...valid, email: undefined });
    expect(error).toBeDefined();
  });

  it('rejects invalid email format', () => {
    const { error } = registerSchema.validate({ ...valid, email: 'not-an-email' });
    expect(error).toBeDefined();
  });

  it('rejects password shorter than 8 characters', () => {
    const { error } = registerSchema.validate({ ...valid, password: 'Ab1' });
    expect(error).toBeDefined();
  });

  it('rejects password without an uppercase letter', () => {
    const { error } = registerSchema.validate({ ...valid, password: 'password1' });
    expect(error).toBeDefined();
  });

  it('rejects password without a number', () => {
    const { error } = registerSchema.validate({ ...valid, password: 'PasswordOnly' });
    expect(error).toBeDefined();
  });

  it('rejects fullName shorter than 2 characters', () => {
    const { error } = registerSchema.validate({ ...valid, fullName: 'J' });
    expect(error).toBeDefined();
  });

  it('lowercases and trims the email', () => {
    const { value } = registerSchema.validate({ ...valid, email: '  OFFICER@Test.Example.COM  ' });
    expect(value.email).toBe('officer@test.example.com');
  });

  it('defaults role to REGISTRATION_OFFICER when omitted', () => {
    const { value, error } = registerSchema.validate({ ...valid, role: undefined });
    expect(error).toBeUndefined();
    expect(value.role).toBe('REGISTRATION_OFFICER');
  });

  it('rejects an invalid role', () => {
    const { error } = registerSchema.validate({ ...valid, role: 'SUPER_ADMIN' });
    expect(error).toBeDefined();
  });

  it('strips unknown fields', () => {
    const { value } = registerSchema.validate({ ...valid, extraField: 'should be removed' }, { stripUnknown: true });
    expect((value as Record<string, unknown>).extraField).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Login schema
// ---------------------------------------------------------------------------

describe('loginSchema', () => {
  it('accepts valid credentials', () => {
    const { error } = loginSchema.validate({ email: 'user@example.com', password: 'anypassword' });
    expect(error).toBeUndefined();
  });

  it('rejects missing email', () => {
    const { error } = loginSchema.validate({ password: 'anypassword' });
    expect(error).toBeDefined();
  });

  it('rejects missing password', () => {
    const { error } = loginSchema.validate({ email: 'user@example.com' });
    expect(error).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Email verification schema
// ---------------------------------------------------------------------------

describe('verifyEmailSchema', () => {
  const validToken = 'a'.repeat(64); // 64-char hex string

  it('accepts a valid 64-char hex token', () => {
    const { error } = verifyEmailSchema.validate({ token: validToken });
    expect(error).toBeUndefined();
  });

  it('rejects a token that is too short', () => {
    const { error } = verifyEmailSchema.validate({ token: 'abc123' });
    expect(error).toBeDefined();
  });

  it('rejects a non-hex token', () => {
    const { error } = verifyEmailSchema.validate({ token: 'z'.repeat(64) });
    expect(error).toBeDefined();
  });

  it('rejects missing token', () => {
    const { error } = verifyEmailSchema.validate({});
    expect(error).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Forgot password schema
// ---------------------------------------------------------------------------

describe('forgotPasswordSchema', () => {
  it('accepts a valid email', () => {
    const { error } = forgotPasswordSchema.validate({ email: 'user@example.com' });
    expect(error).toBeUndefined();
  });

  it('rejects an invalid email', () => {
    const { error } = forgotPasswordSchema.validate({ email: 'not-email' });
    expect(error).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Reset password schema
// ---------------------------------------------------------------------------

describe('resetPasswordSchema', () => {
  const validToken = 'b'.repeat(64);

  it('accepts matching passwords and a valid token', () => {
    const { error } = resetPasswordSchema.validate({
      token: validToken,
      newPassword: 'NewPassword1',
      confirmPassword: 'NewPassword1',
    });
    expect(error).toBeUndefined();
  });

  it('rejects mismatched passwords', () => {
    const { error } = resetPasswordSchema.validate({
      token: validToken,
      newPassword: 'NewPassword1',
      confirmPassword: 'DifferentPassword1',
    });
    expect(error).toBeDefined();
  });

  it('rejects a weak new password', () => {
    const { error } = resetPasswordSchema.validate({
      token: validToken,
      newPassword: 'weak',
      confirmPassword: 'weak',
    });
    expect(error).toBeDefined();
  });
});
