/**
 * tests/unit/validate.test.ts
 *
 * Unit tests for the Joi validation middleware factory.
 */

import Joi from 'joi';
import type { Request, Response, NextFunction } from 'express';
import { validate } from '../../src/common/middleware/validate';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mockReq(overrides: Partial<Request> = {}): Request {
  return {
    body: {},
    params: {},
    query: {},
    ...overrides,
  } as unknown as Request;
}

function mockRes(): { status: jest.Mock; json: jest.Mock; res: Response } {
  const res = {} as Response;
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return { status: res.status as jest.Mock, json: res.json as jest.Mock, res };
}

const next: NextFunction = jest.fn();

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('validate() middleware', () => {
  const schema = Joi.object({
    name: Joi.string().min(2).max(100).required(),
    age: Joi.number().integer().min(0).optional(),
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls next() when body is valid', () => {
    const req = mockReq({ body: { name: 'Amina' } });
    const { res } = mockRes();

    validate(schema, 'body')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(); // called with no args = success
  });

  it('replaces req.body with the validated (coerced) value', () => {
    const req = mockReq({ body: { name: 'Amina', age: '30' } }); // age as string
    const { res } = mockRes();

    validate(schema, 'body')(req, res, next);

    // Joi converts "30" to 30 when convert: true
    expect((req.body as { age: number }).age).toBe(30);
  });

  it('strips unknown fields from req.body', () => {
    const req = mockReq({ body: { name: 'Amina', unknownField: 'should be removed' } });
    const { res } = mockRes();

    validate(schema, 'body')(req, res, next);

    expect((req.body as Record<string, unknown>).unknownField).toBeUndefined();
  });

  it('returns 400 with VALIDATION_ERROR when required field is missing', () => {
    const req = mockReq({ body: {} }); // name is required
    const { status, json, res } = mockRes();

    validate(schema, 'body')(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      })
    );
  });

  it('includes field-level details in validation error response', () => {
    const req = mockReq({ body: {} });
    const { json, res } = mockRes();

    validate(schema, 'body')(req, res, next);

    const response = (json.mock.calls[0] as [{ error: { details: Array<{ field: string }> } }])[0];
    expect(response.error.details).toBeInstanceOf(Array);
    expect(response.error.details.length).toBeGreaterThan(0);
    expect(response.error.details[0]).toHaveProperty('field');
    expect(response.error.details[0]).toHaveProperty('message');
  });

  it('reports all validation errors (abortEarly: false)', () => {
    const multiSchema = Joi.object({
      firstName: Joi.string().required(),
      lastName: Joi.string().required(),
    });

    const req = mockReq({ body: {} }); // both fields missing
    const { json, res } = mockRes();

    validate(multiSchema, 'body')(req, res, next);

    const response = (json.mock.calls[0] as [{ error: { details: unknown[] } }])[0];
    // Should report both missing fields, not just the first
    expect(response.error.details.length).toBe(2);
  });

  it('validates query parameters when target is "query"', () => {
    const querySchema = Joi.object({
      page: Joi.number().integer().min(1).default(1),
    });

    const req = mockReq({ query: { page: 'invalid' } });
    const { status, res } = mockRes();

    validate(querySchema, 'query')(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
  });

  it('validates route parameters when target is "params"', () => {
    const paramsSchema = Joi.object({
      id: Joi.string().uuid({ version: 'uuidv4' }).required(),
    });

    const req = mockReq({ params: { id: 'not-a-uuid' } });
    const { status, res } = mockRes();

    validate(paramsSchema, 'params')(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
  });

  it('defaults to "body" when no target is specified', () => {
    const req = mockReq({ body: {} }); // name is required
    const { status, res } = mockRes();

    validate(schema)(req, res, next); // no target arg

    expect(status).toHaveBeenCalledWith(400);
  });

  it('allows a valid UUID param through', () => {
    const paramsSchema = Joi.object({
      id: Joi.string().uuid({ version: 'uuidv4' }).required(),
    });

    const req = mockReq({ params: { id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11' } });
    const { res } = mockRes();

    validate(paramsSchema, 'params')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});
