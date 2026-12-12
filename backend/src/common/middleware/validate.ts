/**
 * src/common/middleware/validate.ts
 *
 * Reusable Joi validation middleware factory.
 *
 * Rules (from skills.md §8):
 *  - Validate body, params, or query before any controller runs.
 *  - abortEarly: false — collect all validation errors, not just the first.
 *  - stripUnknown: true — remove fields not defined in the schema.
 *  - convert: true — coerce compatible types (e.g. "123" → 123 for query params).
 *  - Return structured 400 responses; never reach controllers with invalid data.
 *  - Never expose internal Joi error details beyond field + message.
 *
 * Usage in a route file:
 *   import { validate } from '../common/middleware/validate';
 *   import { createFarmerSchema } from './farmers.validation';
 *
 *   router.post(
 *     '/farmers',
 *     authenticate,
 *     authorize(['ADMIN']),
 *     validate(createFarmerSchema, 'body'),
 *     farmersController.createFarmer
 *   );
 *
 * Multiple targets on one route:
 *   router.get(
 *     '/farmers/:farmerId',
 *     validate(farmerParamsSchema, 'params'),
 *     validate(farmerQuerySchema, 'query'),
 *     farmersController.getFarmer
 *   );
 */

import Joi from 'joi';
import type { Request, Response, NextFunction } from 'express';
import type { ErrorDetail } from '../responses/apiResponse';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ValidateTarget = 'body' | 'params' | 'query';

// ---------------------------------------------------------------------------
// Middleware factory
// ---------------------------------------------------------------------------

/**
 * Returns an Express middleware that validates req[target] against schema.
 * On success, replaces req[target] with the validated (and coerced) value.
 * On failure, responds immediately with 400 and structured error details.
 *
 * @param schema  — A compiled Joi ObjectSchema
 * @param target  — Which part of the request to validate ('body' | 'params' | 'query')
 */
export function validate(
  schema: Joi.ObjectSchema,
  target: ValidateTarget = 'body'
): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req[target], {
      abortEarly: false,     // Collect all errors, not just the first
      stripUnknown: true,    // Remove unknown fields (security: ignore unexpected input)
      convert: true,         // Coerce types (useful for query params: "1" → 1)
      allowUnknown: false,   // Explicitly deny unknown keys (redundant with stripUnknown but clear intent)
    });

    if (error) {
      const details: ErrorDetail[] = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message.replace(/['"]/g, ''), // Remove Joi's surrounding quotes from field names
      }));

      res.status(400).json({
        success: false,
        message: 'Request validation failed.',
        error: {
          code: 'VALIDATION_ERROR',
          details,
        },
      });
      return;
    }

    // Replace req[target] with the validated and coerced value
    // TypeScript: cast through unknown is safe — Joi has already validated the shape
    (req as unknown as Record<string, unknown>)[target] = value;
    next();
  };
}

// ---------------------------------------------------------------------------
// Common reusable sub-schemas for use across module validation files
// ---------------------------------------------------------------------------

/** UUID path parameter — use in params schemas */
export const uuidParam = Joi.string().uuid({ version: 'uuidv4' }).required();

/** Standard pagination query parameters */
export const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(20),
});

/** ISO 8601 date string */
export const isoDateString = Joi.string().isoDate();
