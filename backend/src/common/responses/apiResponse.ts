/**
 * src/common/responses/apiResponse.ts
 *
 * Standardised API response builders.
 *
 * All API responses use the envelope defined in skills.md §6:
 *
 *   Success:
 *   { success: true, message: "...", data: {...}, meta: {...} }
 *
 *   Error:
 *   { success: false, message: "...", error: { code: "...", details: [...] } }
 *
 * Usage in a controller:
 *   res.status(200).json(success({ farmer }, 'Farmer retrieved.'));
 *   res.status(201).json(created({ farmer }, 'Farmer registered.'));
 *   res.status(400).json(badRequest('Validation failed.', 'VALIDATION_ERROR', details));
 *   next(new NotFoundError('Farmer not found'));  // prefer throwing; handler formats it
 */

import type { Response } from 'express';

// ---------------------------------------------------------------------------
// Response shape types
// ---------------------------------------------------------------------------

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SuccessResponse<T = unknown> {
  success: true;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ErrorResponse {
  success: false;
  message: string;
  error: {
    code: string;
    details?: ErrorDetail[];
  };
}

// ---------------------------------------------------------------------------
// Success response builders
// ---------------------------------------------------------------------------

/** 200 OK — standard success with a data payload */
export function success<T>(data: T, message = 'Success.'): SuccessResponse<T> {
  return { success: true, message, data };
}

/** 200 OK — paginated list response */
export function paginated<T>(
  data: T,
  meta: PaginationMeta,
  message = 'Success.'
): SuccessResponse<T> {
  return { success: true, message, data, meta };
}

/** 201 Created — resource was created */
export function created<T>(data: T, message = 'Created successfully.'): SuccessResponse<T> {
  return { success: true, message, data };
}

// ---------------------------------------------------------------------------
// Error response builders
//
// Prefer throwing AppError subclasses from services and letting the global
// error handler format the response. These builders are for cases where
// an error response must be constructed directly (e.g., in middleware).
// ---------------------------------------------------------------------------

export function badRequest(
  message: string,
  code = 'BAD_REQUEST',
  details?: ErrorDetail[]
): ErrorResponse {
  return {
    success: false,
    message,
    error: { code, ...(details ? { details } : {}) },
  };
}

export function notFound(message = 'Not found.'): ErrorResponse {
  return { success: false, message, error: { code: 'NOT_FOUND' } };
}

export function unauthorized(message = 'Authentication required.'): ErrorResponse {
  return { success: false, message, error: { code: 'UNAUTHORIZED' } };
}

export function forbidden(message = 'Access denied.'): ErrorResponse {
  return { success: false, message, error: { code: 'FORBIDDEN' } };
}

export function internalError(message = 'An unexpected error occurred.'): ErrorResponse {
  return { success: false, message, error: { code: 'INTERNAL_SERVER_ERROR' } };
}

// ---------------------------------------------------------------------------
// Response sender utility
//
// Use this in controllers to send a typed response in one line.
// ---------------------------------------------------------------------------

export function sendSuccess<T>(res: Response, data: T, message?: string, statusCode = 200): void {
  res.status(statusCode).json(success(data, message));
}

export function sendCreated<T>(res: Response, data: T, message?: string): void {
  res.status(201).json(created(data, message));
}

export function sendPaginated<T>(
  res: Response,
  data: T,
  meta: PaginationMeta,
  message?: string
): void {
  res.status(200).json(paginated(data, meta, message));
}

export function sendNoContent(res: Response): void {
  res.status(204).send();
}
