/**
 * src/modules/rbac/rbac.service.ts
 *
 * Core RBAC service.
 *
 * Responsibilities:
 *  - Load a user's effective permissions from their active UserRole assignments.
 *  - Check whether a user holds a specific permission code.
 *  - Determine a user's geographical access scope from their StaffAssignment.
 *  - Build Prisma WHERE filters that scope queries to authorised records.
 *
 * Rules (skills.md §15–16):
 *  - All authorisation decisions happen on the backend.
 *  - Geographical scoping is enforced at the database query level.
 *  - Attempting to access a record outside scope returns 403, not 404.
 *  - ADMIN and PROGRAMME_MANAGER roles bypass geographical restrictions.
 *  - Expired or revoked UserRole assignments do not grant permissions.
 */

import prisma from '../../config/database';
import { logger } from '../../infrastructure/logging';
import type { StaffRole } from '@prisma/client';

const rbacLog = logger.child({ module: 'rbac.service' });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GeographicalScope {
  zoneId: string | null;
  blockId: string | null;
  cellId: string | null;
  departmentId: string | null;
  /** null = institution-wide (no restriction). Empty array = no access. */
  zoneIds: string[] | null;
  blockIds: string[] | null;
  cellIds: string[] | null;
}

export interface UserPermissions {
  userId: string;
  permissionCodes: Set<string>;
  roles: string[];
  scope: GeographicalScope;
}

// ---------------------------------------------------------------------------
// Institution-wide roles — bypass geographical restrictions
// ---------------------------------------------------------------------------

const INSTITUTION_WIDE_ROLES: StaffRole[] = ['ADMIN', 'PROGRAMME_MANAGER'];

// ---------------------------------------------------------------------------
// loadUserPermissions
// ---------------------------------------------------------------------------

export async function loadUserPermissions(userId: string): Promise<UserPermissions> {
  const now = new Date();

  const userRoles = await prisma.userRole.findMany({
    where: {
      userId,
      isActive: true,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: {
      role: {
        include: {
          rolePermissions: { include: { permission: true } },
        },
      },
    },
  });

  const permissionCodes = new Set<string>();
  const roleCodes: string[] = [];

  for (const ur of userRoles) {
    if (!ur.role.isActive) continue;
    roleCodes.push(ur.role.code);
    for (const rp of ur.role.rolePermissions) {
      permissionCodes.add(rp.permission.code);
    }
  }

  const scope = await resolveGeographicalScope(userId);

  rbacLog.debug(
    { userId, roles: roleCodes, permissionCount: permissionCodes.size },
    'User permissions loaded'
  );

  return { userId, permissionCodes, roles: roleCodes, scope };
}

// ---------------------------------------------------------------------------
// Permission checks
// ---------------------------------------------------------------------------

export function hasPermission(perms: UserPermissions, code: string): boolean {
  return perms.permissionCodes.has(code);
}

export function hasAnyPermission(perms: UserPermissions, codes: string[]): boolean {
  return codes.some((c) => perms.permissionCodes.has(c));
}

export function hasAllPermissions(perms: UserPermissions, codes: string[]): boolean {
  return codes.every((c) => perms.permissionCodes.has(c));
}

export function hasRole(perms: UserPermissions, roleCode: string): boolean {
  return perms.roles.includes(roleCode);
}

// ---------------------------------------------------------------------------
// resolveGeographicalScope
// ---------------------------------------------------------------------------

async function resolveGeographicalScope(userId: string): Promise<GeographicalScope> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  if (user && INSTITUTION_WIDE_ROLES.includes(user.role)) {
    return {
      zoneId: null, blockId: null, cellId: null, departmentId: null,
      zoneIds: null, blockIds: null, cellIds: null,
    };
  }

  const assignment = await prisma.staffAssignment.findFirst({
    where: { userId, isActive: true },
    orderBy: { assignedAt: 'desc' },
  });

  if (!assignment) {
    return {
      zoneId: null, blockId: null, cellId: null, departmentId: null,
      zoneIds: [], blockIds: [], cellIds: [],
    };
  }

  return {
    zoneId: assignment.zoneId,
    blockId: assignment.blockId,
    cellId: assignment.cellId,
    departmentId: assignment.departmentId,
    zoneIds: assignment.zoneId ? [assignment.zoneId] : [],
    blockIds: assignment.blockId ? [assignment.blockId] : null,
    cellIds: assignment.cellId ? [assignment.cellId] : null,
  };
}

// ---------------------------------------------------------------------------
// buildGeographicalFilter
// Returns a Prisma WHERE fragment scoped to the user's authorised geography.
// ---------------------------------------------------------------------------

export function buildGeographicalFilter(scope: GeographicalScope): Record<string, unknown> {
  if (scope.zoneIds === null) return {}; // institution-wide

  if ((scope.zoneIds?.length ?? 0) === 0) {
    return { id: { in: [] } }; // no access
  }

  if (scope.cellIds && scope.cellIds.length > 0) {
    return { cellId: { in: scope.cellIds } };
  }

  if (scope.blockIds && scope.blockIds.length > 0) {
    return { blockId: { in: scope.blockIds } };
  }

  if (scope.zoneIds && scope.zoneIds.length > 0) {
    return { zoneId: { in: scope.zoneIds } };
  }

  return { id: { in: [] } };
}

// ---------------------------------------------------------------------------
// isWithinScope
// Validates a specific resource's geography against the user's scope.
// ---------------------------------------------------------------------------

export function isWithinScope(
  scope: GeographicalScope,
  target: { zoneId?: string | null; blockId?: string | null; cellId?: string | null }
): boolean {
  if (scope.zoneIds === null) return true;
  if ((scope.zoneIds?.length ?? 0) === 0) return false;

  if (target.cellId && scope.cellIds && scope.cellIds.length > 0) {
    return scope.cellIds.includes(target.cellId);
  }
  if (target.blockId && scope.blockIds && scope.blockIds.length > 0) {
    return scope.blockIds.includes(target.blockId);
  }
  if (target.zoneId && scope.zoneIds.length > 0) {
    return scope.zoneIds.includes(target.zoneId);
  }

  return false;
}

// ---------------------------------------------------------------------------
// Super-admin helpers
// ---------------------------------------------------------------------------

export async function isSuperAdmin(userId: string): Promise<boolean> {
  const count = await prisma.userRole.count({
    where: {
      userId, isActive: true, revokedAt: null,
      role: { code: 'SUPER_ADMIN', isActive: true },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });
  return count > 0;
}

export async function countActiveSuperAdmins(): Promise<number> {
  return prisma.userRole.count({
    where: {
      isActive: true, revokedAt: null,
      role: { code: 'SUPER_ADMIN', isActive: true },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      user: { status: 'ACTIVE', deletedAt: null },
    },
  });
}

export async function getUserRoleSummary(userId: string): Promise<Array<{
  roleId: string; roleCode: string; roleName: string;
  assignedAt: Date; expiresAt: Date | null;
}>> {
  const userRoles = await prisma.userRole.findMany({
    where: {
      userId, isActive: true, revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    include: { role: { select: { id: true, code: true, name: true } } },
    orderBy: { assignedAt: 'asc' },
  });

  return userRoles.map((ur) => ({
    roleId: ur.role.id,
    roleCode: ur.role.code,
    roleName: ur.role.name,
    assignedAt: ur.assignedAt,
    expiresAt: ur.expiresAt,
  }));
}
