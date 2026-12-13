/**
 * src/health/health.controller.ts
 *
 * Health check endpoint controller.
 *
 * GET /api/v1/health
 *  — Returns application liveness status (always succeeds if the process is running).
 *
 * GET /api/v1/health/db
 *  — Returns database connectivity status (Prisma ping).
 *    Requires a live DATABASE_URL connection to return 'connected'.
 *    Returns 'unavailable' cleanly if the database is unreachable — never crashes.
 *
 * Rules:
 *  - Health endpoints are unauthenticated (used by Render health checks and monitoring).
 *  - Do not report the database as healthy unless a real connectivity check succeeds.
 *  - Never expose database credentials or connection details in the response.
 */

import type { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { sendSuccess } from '../common/responses/apiResponse';
import { env } from '../config/env';

// ---------------------------------------------------------------------------
// GET /api/v1/health
// Application liveness check
// ---------------------------------------------------------------------------

export async function healthCheck(
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  sendSuccess(
    res,
    {
      status: 'healthy',
      service: 'PADP Digital API',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
    },
    'PADP Digital backend is running.'
  );
}

/**
 * GET /api/v1/health/live
 * Liveness probe: process is running.
 */
export async function livenessCheck(_req: Request, res: Response): Promise<void> {
  res.status(200).json({
    success: true,
    message: 'Service is live.',
    data: { status: 'live', timestamp: new Date().toISOString() },
  });
}

/**
 * GET /api/v1/health/ready
 * Readiness probe: checks critical dependencies (database).
 */
export async function readinessCheck(_req: Request, res: Response): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      message: 'Service is ready.',
      data: { status: 'ready', database: 'connected', timestamp: new Date().toISOString() },
    });
  } catch {
    res.status(503).json({
      success: false,
      message: 'Service is not ready.',
      error: { code: 'NOT_READY' },
    });
  }
}

// ---------------------------------------------------------------------------
// GET /api/v1/health/db
// Database readiness check
// ---------------------------------------------------------------------------

export async function databaseCheck(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Execute a minimal query that succeeds if the database is reachable
    await prisma.$queryRaw`SELECT 1`;

    sendSuccess(
      res,
      {
        status: 'connected',
        service: 'PADP Digital API',
        database: 'PostgreSQL',
        timestamp: new Date().toISOString(),
      },
      'Database connection is healthy.'
    );
  } catch (err) {
    // Database is unreachable — return a structured 503 without crashing
    // Log the error but do not expose connection details to the client
    res.status(503).json({
      success: false,
      message: 'Database is currently unavailable.',
      error: {
        code: 'DATABASE_UNAVAILABLE',
        // No internal details — the full error is logged server-side
      },
    });
    // Pass to error handler for server-side logging
    next(err);
  }
}
