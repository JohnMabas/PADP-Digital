/**
 * tests/unit/errors.test.ts
 *
 * Unit tests for AppError and all custom error subclasses.
 */

import {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  BusinessRuleError,
  RateLimitError,
  InternalError,
} from '../../src/common/errors/AppError';

describe('AppError', () => {
  it('creates an error with correct properties', () => {
    const err = new AppError('Test error', 400, 'TEST_CODE');
    expect(err.message).toBe('Test error');
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('TEST_CODE');
    expect(err.isOperational).toBe(true);
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppError);
  });

  it('allows isOperational to be set to false', () => {
    const err = new AppError('Fatal', 500, 'FATAL', false);
    expect(err.isOperational).toBe(false);
  });

  it('captures a stack trace', () => {
    const err = new AppError('With stack', 500, 'CODE');
    expect(err.stack).toBeDefined();
  });
});

describe('ValidationError', () => {
  it('has statusCode 400 and code VALIDATION_ERROR', () => {
    const err = new ValidationError('Invalid input');
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.isOperational).toBe(true);
  });

  it('stores validation details when provided', () => {
    const details = [{ field: 'email', message: 'email is required' }];
    const err = new ValidationError('Validation failed', details);
    expect(err.details).toEqual(details);
  });

  it('has undefined details when none provided', () => {
    const err = new ValidationError('Validation failed');
    expect(err.details).toBeUndefined();
  });
});

describe('AuthenticationError', () => {
  it('has statusCode 401 and code UNAUTHORIZED', () => {
    const err = new AuthenticationError();
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
  });

  it('uses default message when none provided', () => {
    const err = new AuthenticationError();
    expect(err.message).toBe('Authentication required.');
  });

  it('uses custom message when provided', () => {
    const err = new AuthenticationError('Session expired.');
    expect(err.message).toBe('Session expired.');
  });
});

describe('AuthorizationError', () => {
  it('has statusCode 403 and code FORBIDDEN', () => {
    const err = new AuthorizationError();
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
  });
});

describe('NotFoundError', () => {
  it('has statusCode 404 and code NOT_FOUND', () => {
    const err = new NotFoundError();
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
  });

  it('uses custom message when provided', () => {
    const err = new NotFoundError('Farmer not found.');
    expect(err.message).toBe('Farmer not found.');
  });
});

describe('ConflictError', () => {
  it('has statusCode 409 and code CONFLICT', () => {
    const err = new ConflictError();
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe('CONFLICT');
  });
});

describe('BusinessRuleError', () => {
  it('has statusCode 422 and default code BUSINESS_RULE_VIOLATION', () => {
    const err = new BusinessRuleError('Programme is closed.');
    expect(err.statusCode).toBe(422);
    expect(err.code).toBe('BUSINESS_RULE_VIOLATION');
    expect(err.message).toBe('Programme is closed.');
  });

  it('accepts a custom code', () => {
    const err = new BusinessRuleError('No stock.', 'INSUFFICIENT_STOCK');
    expect(err.code).toBe('INSUFFICIENT_STOCK');
  });
});

describe('RateLimitError', () => {
  it('has statusCode 429 and code RATE_LIMIT_EXCEEDED', () => {
    const err = new RateLimitError();
    expect(err.statusCode).toBe(429);
    expect(err.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});

describe('InternalError', () => {
  it('has statusCode 500 and code INTERNAL_SERVER_ERROR', () => {
    const err = new InternalError();
    expect(err.statusCode).toBe(500);
    expect(err.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('is not operational (indicates a programming bug)', () => {
    const err = new InternalError();
    expect(err.isOperational).toBe(false);
  });
});
