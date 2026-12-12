/**
 * tests/integration/errorHandler.test.ts
 *
 * Integration tests for the global error handler.
 * Builds a minimal Express app that uses the same error handler and
 * security middleware as the real app, with test routes injected before
 * the 404 and error handlers.
 */

import request from 'supertest';
import express, { type Application, type Router } from 'express';
import {
  helmetMiddleware,
  corsMiddleware,
  jsonParser,
  urlencodedParser,
  cookieParserMiddleware,
} from '../../src/common/middleware/security';
import { requestLogger } from '../../src/infrastructure/logging/requestLogger';
import { notFoundHandler, errorHandler } from '../../src/common/middleware/errorHandler';
import {
  NotFoundError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  BusinessRuleError,
} from '../../src/common/errors/AppError';

// ---------------------------------------------------------------------------
// Build a test app that injects error-triggering routes before the handlers
// ---------------------------------------------------------------------------

function buildTestApp(): Application {
  const app = express();
  app.disable('x-powered-by');

  // Apply real security middleware
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(jsonParser);
  app.use(urlencodedParser);
  app.use(cookieParserMiddleware);
  app.use(requestLogger);

  // Test routes — injected before 404 and error handlers
  const testRouter: Router = express.Router();

  testRouter.get('/not-found', (_req, _res, next) => {
    next(new NotFoundError('Test resource not found.'));
  });

  testRouter.get('/validation-error', (_req, _res, next) => {
    next(new ValidationError('Validation failed.', [{ field: 'name', message: 'name is required' }]));
  });

  testRouter.get('/auth-error', (_req, _res, next) => {
    next(new AuthenticationError('Session expired.'));
  });

  testRouter.get('/forbidden', (_req, _res, next) => {
    next(new AuthorizationError('Access denied.'));
  });

  testRouter.get('/conflict', (_req, _res, next) => {
    next(new ConflictError('Duplicate farmer code.'));
  });

  testRouter.get('/business-rule', (_req, _res, next) => {
    next(new BusinessRuleError('Programme is closed.'));
  });

  testRouter.get('/unexpected', () => {
    throw new Error('Something completely unexpected.');
  });

  app.use('/test', testRouter);

  // 404 and error handlers — after routes
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Global error handler', () => {
  let app: Application;

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://localhost:5432/padp_test';
    app = buildTestApp();
  });

  it('handles NotFoundError → 404 with NOT_FOUND code', async () => {
    const res = await request(app).get('/test/not-found');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.message).toBe('Test resource not found.');
  });

  it('handles ValidationError → 400 with VALIDATION_ERROR code and details', async () => {
    const res = await request(app).get('/test/validation-error');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ field: 'name', message: 'name is required' }]);
  });

  it('handles AuthenticationError → 401 with UNAUTHORIZED code', async () => {
    const res = await request(app).get('/test/auth-error');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('handles AuthorizationError → 403 with FORBIDDEN code', async () => {
    const res = await request(app).get('/test/forbidden');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('handles ConflictError → 409 with CONFLICT code', async () => {
    const res = await request(app).get('/test/conflict');

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.message).toBe('Duplicate farmer code.');
  });

  it('handles BusinessRuleError → 422 with BUSINESS_RULE_VIOLATION code', async () => {
    const res = await request(app).get('/test/business-rule');

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
  });

  it('handles unexpected errors → 500 with INTERNAL_SERVER_ERROR', async () => {
    const res = await request(app).get('/test/unexpected');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('error responses always include success: false', async () => {
    const endpoints = [
      '/test/not-found',
      '/test/validation-error',
      '/test/auth-error',
      '/test/forbidden',
    ];

    for (const endpoint of endpoints) {
      const res = await request(app).get(endpoint);
      expect(res.body.success).toBe(false);
    }
  });

  it('error responses always include an error.code string', async () => {
    const res = await request(app).get('/test/not-found');
    expect(res.body.error).toBeDefined();
    expect(typeof res.body.error.code).toBe('string');
  });

  it('the 404 handler catches unmatched routes', async () => {
    const res = await request(app).get('/test/this-does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
