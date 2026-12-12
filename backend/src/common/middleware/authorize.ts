/**
 * src/common/middleware/authorize.ts
 *
 * Reusable authorization middleware factory functions.
 *
 * Rules (skills.md §15–16):
 *  - authenticate() must run before any authorize middleware.
 *  - Permissions are loaded from the database on each call (no stale cache).
 *  - Geographical scope is enforced at this layer for route-level checks.
 *  - Returns 401 for unauthenticated, 403 for authenticated but unauthorized.
 *  - 403 responses never reveal whether a record exists outside the user's scope.
 *
 * Usage:
 *   router.get('/farmers', authenticate, requirePermission('farmers.view'), controller);
 *   router.post('/roles', authenticate, requireRole('SUPER_ADMIN'), controller);
 */

import type { Request, Response, NextFunction } from 'express';
import {
  loadUserPermissions,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  hasRole,
  isWithinScope,
  type GeographicalScope,
} from '../../modules/rbac/rbac.service';
import { logger } from '../../infrastructure/logging';

const authzLog = logger.child({ module: 'authorize' });

// ---------------------------------------------------------------------------
// requirePermission
// Requires the authenticated user to hold a specific permission code.
// ---------------------------------------------------------------------------

export function requirePermission(permissionCode: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.', error: { code: 'UNAUTHORIZED' } });
      return;
    }

    try {
      const perms = await loadUserPermissions(req.user.id);
      // Attach permissions to req for downstream use
      req.userPermissions = perms;

      if (!hasPermission(perms, permissionCode)) {
        authzLog.warn({ userId: req.user.id, required: permissionCode, path: req.path }, 'Permission denied');
        res.status(403).json({ success: false, message: 'You do not have permission to perform this action.', error: { code: 'FORBIDDEN' } });
        return;
      }

      // Attach permissions to req for downstream use
      req.userPermissions = perms;
      next();
    } catch (err) {
      next(err);
    }
  };
}

// ---------------------------------------------------------------------------
// requireAnyPermission
// Requires at least one of the listed permission codes.
// ---------------------------------------------------------------------------

export function requireAnyPermission(permissionCodes: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.', error: { code: 'UNAUTHORIZED' } });
      return;
    }

    try {
      const perms = await loadUserPermissions(req.user.id);
      req.userPermissions = perms;

      if (!hasAnyPermission(perms, permissionCodes)) {
        authzLog.warn({ userId: req.user.id, required: permissionCodes, path: req.path }, 'Permission denied');
        res.status(403).json({ success: false, message: 'You do not have permission to perform this action.', error: { code: 'FORBIDDEN' } });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

// ---------------------------------------------------------------------------
// requireAllPermissions
// Requires all listed permission codes.
// ---------------------------------------------------------------------------

export function requireAllPermissions(permissionCodes: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.', error: { code: 'UNAUTHORIZED' } });
      return;
    }

    try {
      const perms = await loadUserPermissions(req.user.id);
      req.userPermissions = perms;

      if (!hasAllPermissions(perms, permissionCodes)) {
        authzLog.warn({ userId: req.user.id, required: permissionCodes, path: req.path }, 'Permission denied');
        res.status(403).json({ success: false, message: 'You do not have permission to perform this action.', error: { code: 'FORBIDDEN' } });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

// ---------------------------------------------------------------------------
// requireRole
// Requires a specific role code (e.g. 'SUPER_ADMIN').
// ---------------------------------------------------------------------------

export function requireRole(roleCode: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.', error: { code: 'UNAUTHORIZED' } });
      return;
    }

    try {
      const perms = await loadUserPermissions(req.user.id);
      req.userPermissions = perms;

      if (!hasRole(perms, roleCode)) {
        authzLog.warn({ userId: req.user.id, requiredRole: roleCode, path: req.path }, 'Role check failed');
        res.status(403).json({ success: false, message: 'You do not have permission to perform this action.', error: { code: 'FORBIDDEN' } });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

// ---------------------------------------------------------------------------
// requireGeographicalScope
// Validates that a resource target is within the user's geographical scope.
// target is a function that extracts { zoneId, blockId, cellId } from req.
// ---------------------------------------------------------------------------

export function requireGeographicalScope(
  targetExtractor: (req: Request) => { zoneId?: string | null; blockId?: string | null; cellId?: string | null }
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.', error: { code: 'UNAUTHORIZED' } });
      return;
    }

    try {
      // Load permissions if not already attached
      const perms = req.userPermissions ?? await loadUserPermissions(req.user.id);
      req.userPermissions = perms;

      const target = targetExtractor(req);

      if (!isWithinScope(perms.scope, target)) {
        authzLog.warn({ userId: req.user.id, target, path: req.path }, 'Geographical scope denied');
        // Return 403 — never 404 (do not reveal existence of out-of-scope records)
        res.status(403).json({ success: false, message: 'You do not have permission to access this resource.', error: { code: 'FORBIDDEN' } });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

// ---------------------------------------------------------------------------
// loadPermissionsMiddleware
// Loads and attaches permissions to req without enforcing any specific check.
// Use this when downstream handlers need req.userPermissions but the route
// is accessible to multiple roles.
// ---------------------------------------------------------------------------

export function loadPermissionsMiddleware() {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (req.user && !req.userPermissions) {
      try {
        req.userPermissions = await loadUserPermissions(req.user.id);
      } catch (err) {
        return next(err);
      }
    }
    next();
  };
}

// Re-export scope type for use in controllers
export type { GeographicalScope };
