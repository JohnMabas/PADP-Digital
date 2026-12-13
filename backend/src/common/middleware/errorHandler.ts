/**
 * src/common/middleware/errorHandler.ts
 *
 * Global Express error-handling middleware.
 *
 * Rules (from skills.md §32):
 *  - Must be registered LAST in the middleware chain in app.ts.
 *  - Catches all errors passed via next(err).
 *  - Maps AppError subclasses to their HTTP status codes.
 *  - Handles Prisma known errors (P2002 unique, P2025 not found, P2003 FK).
 *  - Returns a generic 500 for all unexpected errors.
 *  - NEVER exposes stack traces or database internals in production responses.
 *  - Logs the full error server-side regardless of environment.
 */

import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { AppError, ValidationError } from '../errors/AppError';
import { logger } from '../../infrastructure/logging';
import { env } from '../../config/env';
import type { ErrorResponse } from '../responses/apiResponse';

const errorLog = logger.child({ module: 'error-handler' });

// ---------------------------------------------------------------------------
// Global error handler
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Always log the full error server-side
  const requestId = (req as Request & { requestId?: string }).requestId;
  errorLog.error(
    {
      err,
      requestId,
      path: req.path,
      method: req.method,
      userId: req.user?.id,
    },
    `Unhandled error: ${err.message}`
  );

  // -------------------------------------------------------------------------
  // Express body-parser errors (e.g., request entity too large)
  // These are not AppError instances — Express sets err.status or err.statusCode
  // -------------------------------------------------------------------------
  const httpErr = err as Error & { status?: number; statusCode?: number; type?: string };
  const httpStatus = httpErr.status ?? httpErr.statusCode;
  if (httpStatus === 413 || httpErr.type === 'entity.too.large') {
    res.status(413).json({
      success: false,
      message: 'Request body is too large.',
      error: { code: 'PAYLOAD_TOO_LARGE' },
    });
    return;
  }

  // -------------------------------------------------------------------------
  // Known operational errors — AppError subclasses
  // -------------------------------------------------------------------------
  if (err instanceof AppError && err.isOperational) {
    const response: ErrorResponse = {
      success: false,
      message: err.message,
      error: { code: err.code },
    };

    // Attach validation details if present
    if (err instanceof ValidationError && err.details) {
      response.error = { ...response.error, details: [...err.details] };
    }

    res.status(err.statusCode).json(response);
    return;
  }

  // -------------------------------------------------------------------------
  // Prisma known errors — map to appropriate HTTP responses
  // -------------------------------------------------------------------------
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const prismaError = handlePrismaError(err);
    res.status(prismaError.statusCode).json({
      success: false,
      message: prismaError.message,
      error: { code: prismaError.code },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({
      success: false,
      message: 'Invalid data provided.',
      error: { code: 'VALIDATION_ERROR' },
    });
    return;
  }

  // -------------------------------------------------------------------------
  // Unexpected / non-operational errors
  // In development, include the error message for debugging.
  // In production, return a safe generic message.
  // -------------------------------------------------------------------------
  const message = env.isDevelopment
    ? `Internal error: ${err.message}`
    : 'An unexpected error occurred.';

  res.status(500).json({
    success: false,
    message,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      // Only include stack trace in development
      ...(env.isDevelopment ? { stack: err.stack } : {}),
    },
  });
}

// ---------------------------------------------------------------------------
// 404 handler — catches all unmatched routes
// Must be registered AFTER all route handlers and BEFORE errorHandler.
// ---------------------------------------------------------------------------

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    error: { code: 'NOT_FOUND' },
  });
}

// ---------------------------------------------------------------------------
// Prisma error mapper
// ---------------------------------------------------------------------------

interface MappedPrismaError {
  statusCode: number;
  code: string;
  message: string;
}

function handlePrismaError(
  err: Prisma.PrismaClientKnownRequestError
): MappedPrismaError {
  switch (err.code) {
    case 'P2002': {
      // Unique constraint violation
      const fields = Array.isArray(err.meta?.target)
        ? (err.meta.target as string[]).join(', ')
        : 'field';
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: `A record with this ${fields} already exists.`,
      };
    }
    case 'P2025':
      // Record not found
      return {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'The requested record was not found.',
      };
    case 'P2003':
      // Foreign key constraint failure
      return {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Invalid reference: related record does not exist.',
      };
    case 'P2014':
      // Relation violation
      return {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'The operation would violate a required relationship.',
      };
    default:
      return {
        statusCode: 500,
        code: 'DATABASE_ERROR',
        message: 'A database error occurred.',
      };
  }
}
