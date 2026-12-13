/**
 * src/app.ts
 *
 * Express application factory.
 *
 * Creates and configures the Express app without starting the HTTP server.
 * This separation means tests can import the app without opening a port.
 *
 * Middleware registration order (from skills.md §6):
 *   1.  helmet          — security headers
 *   2.  cors            — allowed origins
 *   3.  json parser     — body parsing with size limit
 *   4.  urlencoded      — form body parsing
 *   5.  cookieParser    — cookie reading (required for Phase 2 sessions)
 *   6.  requestLogger   — log every request
 *   7.  globalRateLimiter — rate limiting
 *   8.  routes          — /api/v1/* module routers
 *   9.  404 handler     — unmatched routes
 *   10. errorHandler    — global error handler (must be last)
 *
 * Note: Session middleware (express-session) is NOT registered here.
 * It will be added in Phase B1 when authentication is implemented.
 */

import express, { type Application } from 'express';
import passport from 'passport';
import { env } from './config/env';
import { apiConfig } from './config/app.config';
import {
  helmetMiddleware,
  corsMiddleware,
  jsonParser,
  urlencodedParser,
  cookieParserMiddleware,
  requestIdMiddleware,
  globalRateLimiter,
} from './common/middleware/security';
import { requestLogger } from './infrastructure/logging/requestLogger';
import { notFoundHandler, errorHandler } from './common/middleware/errorHandler';
import { apiRouter } from './routes/index';
import { configureGoogleStrategy } from './modules/auth/oauth.service';

export function createApp(): Application {
  const app = express();

  // Disable the X-Powered-By header (helmet's hidePoweredBy does this too,
  // but belt-and-braces approach)
  app.disable('x-powered-by');

  // Trust the first proxy hop — required when deployed behind Render's reverse proxy
  // so that req.ip returns the real client IP, not the proxy IP
  if (env.isProduction) {
    app.set('trust proxy', 1);
  }

  // -------------------------------------------------------------------------
  // 1. Security headers
  // -------------------------------------------------------------------------
  app.use(helmetMiddleware);

  // -------------------------------------------------------------------------
  // 2. CORS — before any route so OPTIONS pre-flight requests are handled
  // -------------------------------------------------------------------------
  app.use(corsMiddleware);

  // -------------------------------------------------------------------------
  // 3–4. Body parsing
  // -------------------------------------------------------------------------
  app.use(jsonParser);
  app.use(urlencodedParser);

  // -------------------------------------------------------------------------
  // 5. Cookie parser (reads the HTTP-only session cookie)
  // -------------------------------------------------------------------------
  app.use(cookieParserMiddleware);

  // -------------------------------------------------------------------------
  // 6. Passport initialisation (Phase 3 — Google OAuth)
  // We use passport only for the OAuth strategy. Session serialisation is
  // handled by our own Prisma-backed session store, not passport sessions.
  // -------------------------------------------------------------------------
  configureGoogleStrategy();
  app.use(passport.initialize());

  // -------------------------------------------------------------------------
  // 6. Request correlation ID
  // -------------------------------------------------------------------------
  app.use(requestIdMiddleware);

  // -------------------------------------------------------------------------
  // 7. Request logging
  // -------------------------------------------------------------------------
  app.use(requestLogger);

  // -------------------------------------------------------------------------
  // 8. Global rate limiting
  // -------------------------------------------------------------------------
  app.use(globalRateLimiter);

  // -------------------------------------------------------------------------
  // 9. API routes
  // -------------------------------------------------------------------------
  app.use(apiConfig.basePath, apiRouter);

  // -------------------------------------------------------------------------
  // 10. 404 handler — must come after all routes
  // -------------------------------------------------------------------------
  app.use(notFoundHandler);

  // -------------------------------------------------------------------------
  // 11. Global error handler — must be the last middleware
  // -------------------------------------------------------------------------
  app.use(errorHandler);

  return app;
}
