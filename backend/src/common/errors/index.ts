/**
 * src/common/errors/index.ts
 * Barrel export for all custom error classes.
 */

export {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  BusinessRuleError,
  RateLimitError,
  InternalError,
} from './AppError';
