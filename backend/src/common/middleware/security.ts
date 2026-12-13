/**
 * src/common/middleware/security.ts
 *
 * Security middleware configuration.
 *
 * Rules (from skills.md §34):
 *  - helmet() for secure HTTP headers (HSTS, X-Content-Type-Options, etc.)
 *  - CORS restricted to configured frontend origin — never wildcard in production.
 *  - Request body size limits — protects against large-payload attacks.
 *  - Rate limiting per IP.
 *  - cookieParser for HTTP-only session cookies (Phase 2 will use this).
 *  - No authentication or session middleware in Phase 1.
 *
 * Registration order in app.ts:
 *   helmetMiddleware → corsMiddleware → body parsing → cookieParser → requestLogger
 *   → rateLimiter → routes → notFoundHandler → errorHandler
 */

import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import express from 'express';
import { randomUUID } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { corsConfig, rateLimitConfig, bodyParserConfig } from '../../config/app.config';

// ---------------------------------------------------------------------------
// Helmet — secure HTTP response headers
// ---------------------------------------------------------------------------

/**
 * Configures secure HTTP headers via helmet.
 *
 * Key headers set:
 *  - Strict-Transport-Security (HSTS) — forces HTTPS
 *  - X-Content-Type-Options: nosniff — prevents MIME sniffing
 *  - X-Frame-Options: DENY — prevents clickjacking
 *  - X-XSS-Protection: 0 — disabled (modern browsers handle XSS better)
 *  - Referrer-Policy: strict-origin-when-cross-origin
 *  - Content-Security-Policy — set to defaults (tighten per phase)
 */
export const helmetMiddleware = helmet({
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true,
  },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  // Hide X-Powered-By: Express header
  hidePoweredBy: true,
});

// ---------------------------------------------------------------------------
// CORS — restricted to configured frontend origin
// ---------------------------------------------------------------------------

export const corsMiddleware = cors(corsConfig);

// ---------------------------------------------------------------------------
// Body parsing
// ---------------------------------------------------------------------------

/** JSON body parser with size limit */
export const jsonParser = express.json({
  limit: bodyParserConfig.jsonLimit,
  strict: true, // Only accept arrays and objects at the top level
});

/** URL-encoded body parser (for form submissions) */
export const urlencodedParser = express.urlencoded({
  extended: false,
  limit: bodyParserConfig.urlencodedLimit,
});

// ---------------------------------------------------------------------------
// Cookie parser
// ---------------------------------------------------------------------------

/**
 * Parses Cookie headers. Required for reading the session cookie in Phase 2.
 * The session secret signing will be added in Phase B1 when session middleware
 * is introduced.
 */
export const cookieParserMiddleware = cookieParser();

/**
 * Attaches a request correlation ID for tracing logs.
 * Uses incoming X-Request-Id when present, otherwise generates one.
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-request-id');
  const requestId = incoming && incoming.trim() ? incoming.trim().slice(0, 128) : randomUUID();
  (req as Request & { requestId?: string }).requestId = requestId;
  res.setHeader('x-request-id', requestId);
  next();
}


// ---------------------------------------------------------------------------
// Rate limiters
// ---------------------------------------------------------------------------

/**
 * Global rate limiter: 100 requests per 15 minutes per IP.
 * Applied to all routes in app.ts.
 */
export const globalRateLimiter = rateLimit({
  windowMs: rateLimitConfig.global.windowMs,
  max: rateLimitConfig.global.max,
  standardHeaders: rateLimitConfig.global.standardHeaders,
  legacyHeaders: rateLimitConfig.global.legacyHeaders,
  message: rateLimitConfig.global.message,
  skipSuccessfulRequests: rateLimitConfig.global.skipSuccessfulRequests,
});

/**
 * Health check rate limiter — slightly more permissive for monitoring tools.
 */
export const healthRateLimiter = rateLimit({
  windowMs: rateLimitConfig.health.windowMs,
  max: rateLimitConfig.health.max,
  standardHeaders: rateLimitConfig.health.standardHeaders,
  legacyHeaders: rateLimitConfig.health.legacyHeaders,
  message: rateLimitConfig.health.message,
});
