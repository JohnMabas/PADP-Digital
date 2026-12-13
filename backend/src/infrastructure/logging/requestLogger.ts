/**
 * src/infrastructure/logging/requestLogger.ts
 *
 * Express middleware that logs every incoming HTTP request and its response.
 *
 * Logs: method, URL path, status code, response time.
 * Does NOT log: request body (may contain personal data), cookies, auth headers.
 *
 * Usage: register as middleware in app.ts before route handlers.
 */

import type { Request, Response, NextFunction } from 'express';
import logger from './logger';

const requestLog = logger.child({ module: 'http' });

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();

  // Log when the response finishes
  res.on('finish', () => {
    const durationMs = Date.now() - startTime;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    const requestId = (req as Request & { requestId?: string }).requestId;

    requestLog[level](
      {
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs,
        // Log IP only — not the full request including personal data
        ip: req.ip ?? req.socket.remoteAddress,
      },
      `${req.method} ${req.path} ${res.statusCode} (${durationMs}ms)`
    );
  });

  next();
}
