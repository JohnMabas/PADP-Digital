/**
 * src/common/middleware/authenticate.ts
 *
 * Authentication middleware.
 *
 * Reads the session cookie, validates the session against the Prisma
 * sessions table, checks account status, and attaches the authenticated
 * user to req.user.
 *
 * Rules (skills.md §12, Phase 3):
 *  - Never trust a userId supplied in the request body or headers.
 *  - Validate the session token against the database on every request.
 *  - Reject expired, revoked or invalid sessions with 401.
 *  - Reject inactive/suspended accounts with 403.
 *  - Do not implement RBAC here — that belongs to Phase 4.
 */

import type { Request, Response, NextFunction } from 'express';
import { validateSession } from '../../modules/auth/auth.service';
import { COOKIE_NAME } from '../../modules/auth/auth.controller';
import { logger } from '../../infrastructure/logging';

const authMiddlewareLog = logger.child({ module: 'authenticate' });

/**
 * Requires a valid, non-expired, non-revoked session.
 * Attaches req.user and req.sessionId.
 * Returns 401 if the session is missing or invalid.
 * Returns 403 if the account is inactive or suspended.
 */
export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.[COOKIE_NAME] as string | undefined;

  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Authentication required.',
      error: { code: 'UNAUTHORIZED' },
    });
    return;
  }

  try {
    const user = await validateSession(token);
    req.user = user;
    req.sessionId = token;
    next();
  } catch (err) {
    const error = err as Error & { statusCode?: number; code?: string };

    // AuthenticationError → 401, BusinessRuleError (account inactive) → 403
    const statusCode = error.statusCode ?? 401;

    authMiddlewareLog.warn(
      { path: req.path, reason: error.message },
      'Authentication failed'
    );

    res.status(statusCode).json({
      success: false,
      message: error.message,
      error: { code: error.code ?? 'UNAUTHORIZED' },
    });
  }
}

/**
 * Optional authentication — attaches req.user if a valid session exists,
 * but does not reject the request if no cookie is present.
 * Use this for endpoints that behave differently for authenticated users
 * (e.g., public advisory pages that show extra controls to logged-in staff).
 */
export async function authenticateOptional(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.[COOKIE_NAME] as string | undefined;

  if (!token) {
    next();
    return;
  }

  try {
    const user = await validateSession(token);
    req.user = user;
    req.sessionId = token;
  } catch {
    // Invalid session — proceed unauthenticated
  }

  next();
}
