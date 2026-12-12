/**
 * src/common/errors/AppError.ts
 *
 * Custom application error classes used throughout the backend.
 *
 * Rules (from skills.md §32):
 *  - Define named error classes for all expected error conditions.
 *  - Throw these from services; the global error handler maps them to HTTP responses.
 *  - Never expose stack traces or internal detail in production responses.
 *  - Use machine-readable error codes for consistent client handling.
 *
 * Usage:
 *   throw new NotFoundError('Farmer not found');
 *   throw new ValidationError('Invalid zone ID');
 *   throw new ConflictError('Farmer code already exists');
 */

// ---------------------------------------------------------------------------
// Base class
// ---------------------------------------------------------------------------

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    isOperational = true
  ) {
    super(message);

    // Restore prototype chain (required when extending built-in classes in TypeScript)
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

// ---------------------------------------------------------------------------
// HTTP 400 — Bad Request / Validation
// ---------------------------------------------------------------------------

export class ValidationError extends AppError {
  public readonly details?: ReadonlyArray<{ field: string; message: string }>;

  constructor(
    message: string,
    details?: ReadonlyArray<{ field: string; message: string }>
  ) {
    super(message, 400, 'VALIDATION_ERROR');
    this.details = details;
  }
}

// ---------------------------------------------------------------------------
// HTTP 401 — Unauthenticated
// ---------------------------------------------------------------------------

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required.') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

// ---------------------------------------------------------------------------
// HTTP 403 — Forbidden
// ---------------------------------------------------------------------------

export class AuthorizationError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message, 403, 'FORBIDDEN');
  }
}

// ---------------------------------------------------------------------------
// HTTP 404 — Not Found
// ---------------------------------------------------------------------------

export class NotFoundError extends AppError {
  constructor(message = 'The requested resource was not found.') {
    super(message, 404, 'NOT_FOUND');
  }
}

// ---------------------------------------------------------------------------
// HTTP 409 — Conflict
// ---------------------------------------------------------------------------

export class ConflictError extends AppError {
  constructor(message = 'A conflict occurred with existing data.') {
    super(message, 409, 'CONFLICT');
  }
}

// ---------------------------------------------------------------------------
// HTTP 422 — Business Rule Violation
// ---------------------------------------------------------------------------

export class BusinessRuleError extends AppError {
  constructor(message: string, code = 'BUSINESS_RULE_VIOLATION') {
    super(message, 422, code);
  }
}

// ---------------------------------------------------------------------------
// HTTP 429 — Rate Limited
// ---------------------------------------------------------------------------

export class RateLimitError extends AppError {
  constructor(message = 'Too many requests. Please try again later.') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

// ---------------------------------------------------------------------------
// HTTP 500 — Internal Server Error
// ---------------------------------------------------------------------------

export class InternalError extends AppError {
  constructor(message = 'An unexpected error occurred.') {
    // isOperational: false — indicates a programming bug, not a user error
    super(message, 500, 'INTERNAL_SERVER_ERROR', false);
  }
}
