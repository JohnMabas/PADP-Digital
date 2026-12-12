/**
 * src/config/app.config.ts
 *
 * Central application configuration derived from validated env vars.
 * Provides typed configuration objects consumed by middleware and services.
 * Keep all runtime configuration here rather than reading process.env directly
 * in individual files.
 */

import { env } from './env';

// ---------------------------------------------------------------------------
// CORS configuration
// ---------------------------------------------------------------------------

export const corsConfig = {
  /**
   * Allowed origins for CORS.
   * In production, this must be restricted to the exact frontend domain.
   * Never use '*' in production.
   */
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void): void => {
    // Allow requests with no origin (e.g., curl, server-to-server, Render health checks)
    if (!origin) {
      callback(null, true);
      return;
    }

    const allowedOrigins = getAllowedOrigins();

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: Origin "${origin}" is not allowed.`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as string[],
  allowedHeaders: ['Content-Type', 'Accept', 'X-Requested-With'] as string[],
  maxAge: 86400, // Pre-flight cache: 24 hours
};

function getAllowedOrigins(): string[] {
  const origins: string[] = [];

  if (env.FRONTEND_URL) {
    origins.push(env.FRONTEND_URL);
  }

  // In development, also allow localhost variants
  if (env.isDevelopment) {
    origins.push(
      'http://localhost:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001'
    );
  }

  return origins;
}

// ---------------------------------------------------------------------------
// Rate limiter configuration
// ---------------------------------------------------------------------------

export const rateLimitConfig = {
  /** Global rate limit: 100 requests per 15 minutes per IP */
  global: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests. Please try again later.',
      error: { code: 'RATE_LIMIT_EXCEEDED' },
    },
    skipSuccessfulRequests: false,
  },

  /** Stricter limit for the health check endpoint: not rate-limited */
  health: {
    windowMs: 1 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many health check requests.',
      error: { code: 'RATE_LIMIT_EXCEEDED' },
    },
  },
} as const;

// ---------------------------------------------------------------------------
// Body parsing limits
// ---------------------------------------------------------------------------

export const bodyParserConfig = {
  /** Maximum JSON body size — protects against large payload attacks */
  jsonLimit: '10kb',
  /** Maximum URL-encoded body size */
  urlencodedLimit: '10kb',
} as const;

// ---------------------------------------------------------------------------
// API versioning
// ---------------------------------------------------------------------------

export const apiConfig = {
  prefix: env.API_PREFIX,
  version: 'v1',
  get basePath(): string {
    return this.prefix;
  },
} as const;

// ---------------------------------------------------------------------------
// Logging configuration
// ---------------------------------------------------------------------------

export const loggingConfig = {
  /**
   * Log level by environment.
   * Production: 'info' — only operational events.
   * Development: 'debug' — verbose including query details.
   * Test: 'silent' — suppress all output during tests.
   */
  level: env.isTest ? 'silent' : env.isProduction ? 'info' : 'debug',
  /**
   * Pretty-print in development. JSON in production for log aggregators.
   */
  prettyPrint: env.isDevelopment,
} as const;

// ---------------------------------------------------------------------------
// Server configuration
// ---------------------------------------------------------------------------

export const serverConfig = {
  port: env.PORT,
  /**
   * Graceful shutdown timeout: wait up to 10 seconds for
   * in-flight requests to complete before forcing close.
   */
  gracefulShutdownTimeoutMs: 10_000,
} as const;
