/**
 * tests/integration/health.test.ts
 *
 * Integration tests for the health endpoint and core app behaviour.
 * Uses supertest to send real HTTP requests against the Express app.
 * No live database required — the /health endpoint does not query the DB.
 */

import request from 'supertest';
import { createApp } from '../../src/app';
import type { Application } from 'express';

let app: Application;

beforeAll(() => {
  // Set test environment so logger is silent and cookies are not forced-secure
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgresql://localhost:5432/padp_test';
  app = createApp();
});

// ---------------------------------------------------------------------------
// GET /api/v1/health
// ---------------------------------------------------------------------------

describe('GET /api/v1/health', () => {
  it('returns 200 with the expected health response shape', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('PADP Digital backend is running.');
    expect(res.body.data).toMatchObject({
      status: 'healthy',
      service: 'PADP Digital API',
    });
    expect(typeof res.body.data.timestamp).toBe('string');
    expect(typeof res.body.data.uptime).toBe('number');
  });

  it('sets the Content-Type to application/json', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  it('includes security headers from helmet', async () => {
    const res = await request(app).get('/api/v1/health');
    // helmet sets X-Content-Type-Options
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    // X-Powered-By should NOT be present
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// 404 handler — unknown routes
// ---------------------------------------------------------------------------

describe('404 handler', () => {
  it('returns 404 with structured error for an unknown GET route', async () => {
    const res = await request(app).get('/api/v1/this-route-does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.message).toContain('Route not found');
  });

  it('returns 404 for an unknown POST route', async () => {
    const res = await request(app).post('/api/v1/unknown-endpoint').send({ data: 'test' });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns 404 for a route outside the api prefix', async () => {
    const res = await request(app).get('/completely-unknown');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns JSON (not HTML) for 404 responses', async () => {
    const res = await request(app).get('/nonexistent');
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });
});

// ---------------------------------------------------------------------------
// API prefix — wrong prefix returns 404, not 500
// ---------------------------------------------------------------------------

describe('API versioning', () => {
  it('returns 404 for a request to /api/v2 (wrong version)', async () => {
    const res = await request(app).get('/api/v2/health');
    expect(res.status).toBe(404);
  });

  it('returns 404 for a request to /health (without /api/v1 prefix)', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// CORS headers
// ---------------------------------------------------------------------------

describe('CORS', () => {
  it('allows requests from the configured frontend origin', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  it('blocks requests from an unexpected origin', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://malicious-site.example.com');

    // CORS error — origin not in allowed list
    // The response body will be a CORS error or missing allow-origin header
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('responds to OPTIONS pre-flight with correct CORS headers', async () => {
    const res = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'GET');

    expect(res.status).toBe(204);
  });
});

// ---------------------------------------------------------------------------
// Content-Type enforcement
// ---------------------------------------------------------------------------

describe('JSON body parsing', () => {
  it('returns 400 when sent a body that exceeds the size limit', async () => {
    // The limit is 10kb — send ~11kb of JSON
    const largeBody = { data: 'x'.repeat(11 * 1024) };

    const res = await request(app)
      .post('/api/v1/health') // POST to any route — body limit applies globally
      .set('Content-Type', 'application/json')
      .send(JSON.stringify(largeBody));

    // Express rejects oversized bodies with 413
    expect(res.status).toBe(413);
  });
});
