/**
 * src/modules/rbac/rbac.controller.ts
 *
 * Controllers for roles, permissions and user-role assignment management.
 *
 * Security rules:
 *  - All endpoints require authenticate() + requirePermission('system.manage_roles')
 *    or 'system.manage_permissions' (applied in routes file).
 *  - System roles (isSystem=true) cannot be deleted.
 *  - Users cannot assign themselves roles.
 *  - Only SUPER_ADMIN can assign the SUPER_ADMIN role.
 *  - Cannot remove last active SUPER_ADMIN.
 *  - All sensitive changes are audit-logged.
 */

import type { Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import { sendSuccess, sendCreated } from '../../common/responses/apiResponse';
import {
  NotFoundError, ConflictError, BusinessRuleError, AuthorizationError,
} from '../../common/errors/AppError';
import { writeAuthAudit } from '../auth/auth.service';
import {
  isSuperAdmin, countActiveSuperAdmins, getUserRoleSummary,
} from './rbac.service';

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

export async function listRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { isActive, page = 1, pageSize = 50 } = req.query as {
      isActive?: string; page?: number; pageSize?: number;
    };

    const where = isActive !== undefined ? { isActive: isActive === 'true' } : {};
    const skip = (Number(page) - 1) * Number(pageSize);

    const [roles, total] = await Promise.all([
      prisma.role.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: Number(pageSize),
        include: { _count: { select: { rolePermissions: true, userRoles: true } } },
      }),
      prisma.role.count({ where }),
    ]);

    sendSuccess(res, {
      roles: roles.map((r) => ({
        id: r.id, name: r.name, code: r.code, description: r.description,
        isSystem: r.isSystem, isActive: r.isActive,
        permissionCount: r._count.rolePermissions,
        userCount: r._count.userRoles,
        createdAt: r.createdAt, updatedAt: r.updatedAt,
      })),
      meta: { total, page: Number(page), pageSize: Number(pageSize), totalPages: Math.ceil(total / Number(pageSize)) },
    });
  } catch (err) { next(err); }
}

export async function getRoleById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { roleId } = req.params as { roleId: string };
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      include: {
        rolePermissions: { include: { permission: { select: { id: true, code: true, name: true, module: true, action: true } } } },
      },
    });

    if (!role) throw new NotFoundError('Role not found.');

    sendSuccess(res, {
      id: role.id, name: role.name, code: role.code, description: role.description,
      isSystem: role.isSystem, isActive: role.isActive,
      permissions: role.rolePermissions.map((rp) => rp.permission),
      createdAt: role.createdAt, updatedAt: role.updatedAt,
    });
  } catch (err) { next(err); }
}

export async function createRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, code, description, isSystem } = req.body as {
      name: string; code: string; description?: string; isSystem: boolean;
    };

    // Only SUPER_ADMIN can create system roles
    if (isSystem && req.user) {
      const superAdmin = await isSuperAdmin(req.user.id);
      if (!superAdmin) throw new AuthorizationError('Only a Super Administrator can create system roles.');
    }

    const existing = await prisma.role.findUnique({ where: { code } });
    if (existing) throw new ConflictError(`A role with code "${code}" already exists.`);

    const role = await prisma.role.create({ data: { name, code, description, isSystem: isSystem ?? false } });

    if (req.user) {
      await writeAuthAudit({ userId: req.user.id, action: 'ROLE_CREATED', entityType: 'role',
        description: `Role "${code}" created`, ipAddress: req.ip,
        metadata: { roleId: role.id, roleCode: code } });
    }

    sendCreated(res, { id: role.id, name: role.name, code: role.code }, 'Role created.');
  } catch (err) { next(err); }
}

export async function updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { roleId } = req.params as { roleId: string };
    const { name, description, isActive } = req.body as { name?: string; description?: string; isActive?: boolean };

    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundError('Role not found.');

    // Cannot deactivate SUPER_ADMIN role if it is the last active one
    if (isActive === false && role.code === 'SUPER_ADMIN') {
      const count = await countActiveSuperAdmins();
      if (count <= 1) throw new BusinessRuleError(
        'Cannot deactivate the SUPER_ADMIN role while at least one active super admin exists.',
        'LAST_SUPER_ADMIN'
      );
    }

    const updated = await prisma.role.update({
      where: { id: roleId },
      data: { ...(name ? { name } : {}), ...(description !== undefined ? { description } : {}), ...(isActive !== undefined ? { isActive } : {}) },
    });

    if (req.user) {
      await writeAuthAudit({ userId: req.user.id, action: 'ROLE_UPDATED', entityType: 'role',
        description: `Role "${role.code}" updated`, ipAddress: req.ip,
        metadata: { roleId, changes: { name, description, isActive } } });
    }

    sendSuccess(res, { id: updated.id, name: updated.name, code: updated.code, isActive: updated.isActive }, 'Role updated.');
  } catch (err) { next(err); }
}

export async function deleteRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { roleId } = req.params as { roleId: string };
    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundError('Role not found.');
    if (role.isSystem) throw new BusinessRuleError('System roles cannot be deleted.', 'SYSTEM_ROLE_PROTECTED');

    await prisma.role.delete({ where: { id: roleId } });

    if (req.user) {
      await writeAuthAudit({ userId: req.user.id, action: 'ROLE_DELETED', entityType: 'role',
        description: `Role "${role.code}" deleted`, ipAddress: req.ip });
    }

    sendSuccess(res, null, 'Role deleted.');
  } catch (err) { next(err); }
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export async function listPermissions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { module: mod, page = 1, pageSize = 100 } = req.query as { module?: string; page?: number; pageSize?: number };
    const where = mod ? { module: mod } : {};
    const skip = (Number(page) - 1) * Number(pageSize);

    const [permissions, total] = await Promise.all([
      prisma.permission.findMany({ where, orderBy: [{ module: 'asc' }, { action: 'asc' }], skip, take: Number(pageSize) }),
      prisma.permission.count({ where }),
    ]);

    sendSuccess(res, {
      permissions,
      meta: { total, page: Number(page), pageSize: Number(pageSize), totalPages: Math.ceil(total / Number(pageSize)) },
    });
  } catch (err) { next(err); }
}

export async function assignPermissionToRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { roleId } = req.params as { roleId: string };
    const { permissionId } = req.body as { permissionId: string };

    const [role, permission] = await Promise.all([
      prisma.role.findUnique({ where: { id: roleId } }),
      prisma.permission.findUnique({ where: { id: permissionId } }),
    ]);

    if (!role) throw new NotFoundError('Role not found.');
    if (!permission) throw new NotFoundError('Permission not found.');

    const existing = await prisma.rolePermission.findUnique({
      where: { roleId_permissionId: { roleId, permissionId } },
    });
    if (existing) throw new ConflictError('Permission is already assigned to this role.');

    await prisma.rolePermission.create({ data: { roleId, permissionId, grantedById: req.user?.id } });

    if (req.user) {
      await writeAuthAudit({ userId: req.user.id, action: 'PERMISSION_ASSIGNED_TO_ROLE',
        entityType: 'role', entityId: roleId, ipAddress: req.ip,
        description: `Permission "${permission.code}" assigned to role "${role.code}"`,
        metadata: { roleCode: role.code, permissionCode: permission.code } });
    }

    sendCreated(res, null, `Permission "${permission.code}" assigned to role "${role.name}".`);
  } catch (err) { next(err); }
}

export async function removePermissionFromRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { roleId, permissionId } = req.params as { roleId: string; permissionId: string };

    const rp = await prisma.rolePermission.findUnique({
      where: { roleId_permissionId: { roleId, permissionId } },
      include: { role: true, permission: true },
    });
    if (!rp) throw new NotFoundError('This permission is not assigned to this role.');

    await prisma.rolePermission.delete({ where: { roleId_permissionId: { roleId, permissionId } } });

    if (req.user) {
      await writeAuthAudit({ userId: req.user.id, action: 'PERMISSION_REMOVED_FROM_ROLE',
        entityType: 'role', entityId: roleId, ipAddress: req.ip,
        description: `Permission "${rp.permission.code}" removed from role "${rp.role.code}"`,
        metadata: { roleCode: rp.role.code, permissionCode: rp.permission.code } });
    }

    sendSuccess(res, null, 'Permission removed from role.');
  } catch (err) { next(err); }
}

// ---------------------------------------------------------------------------
// User-role assignments
// ---------------------------------------------------------------------------

export async function assignRoleToUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AuthorizationError();
    const { userId, roleId, expiresAt, notes } = req.body as {
      userId: string; roleId: string; expiresAt?: string; notes?: string;
    };

    // Cannot assign yourself a role
    if (userId === req.user.id) {
      throw new BusinessRuleError('You cannot assign roles to yourself.', 'SELF_ROLE_ASSIGNMENT');
    }

    const [targetUser, role] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, deletedAt: true } }),
      prisma.role.findUnique({ where: { id: roleId }, select: { id: true, code: true, name: true, isActive: true } }),
    ]);

    if (!targetUser || targetUser.deletedAt !== null) throw new NotFoundError('User not found.');
    if (!role || !role.isActive) throw new NotFoundError('Role not found or inactive.');

    // Only SUPER_ADMIN can assign the SUPER_ADMIN role
    if (role.code === 'SUPER_ADMIN') {
      const actorIsSuperAdmin = await isSuperAdmin(req.user.id);
      if (!actorIsSuperAdmin) throw new AuthorizationError('Only a Super Administrator can assign the Super Administrator role.');
    }

    const existing = await prisma.userRole.findUnique({
      where: { userId_roleId: { userId, roleId } },
    });

    let userRole;
    if (existing) {
      // Re-activate a previously revoked assignment
      if (existing.isActive) throw new ConflictError('This role is already actively assigned to this user.');
      userRole = await prisma.userRole.update({
        where: { userId_roleId: { userId, roleId } },
        data: { isActive: true, revokedAt: null, assignedById: req.user.id,
          assignedAt: new Date(), expiresAt: expiresAt ? new Date(expiresAt) : null, notes: notes ?? null },
      });
    } else {
      userRole = await prisma.userRole.create({
        data: { userId, roleId, assignedById: req.user.id,
          expiresAt: expiresAt ? new Date(expiresAt) : null, notes: notes ?? null },
      });
    }

    await writeAuthAudit({ userId: req.user.id, action: 'ROLE_ASSIGNED_TO_USER',
      entityType: 'user', entityId: userId, ipAddress: req.ip,
      description: `Role "${role.code}" assigned to user ${userId}`,
      metadata: { roleCode: role.code, targetUserId: userId } });

    sendCreated(res, { userRoleId: userRole.id }, `Role "${role.name}" assigned.`);
  } catch (err) { next(err); }
}

export async function revokeRoleFromUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AuthorizationError();
    const { userRoleId } = req.params as { userRoleId: string };

    const userRole = await prisma.userRole.findUnique({
      where: { id: userRoleId },
      include: { role: true, user: { select: { id: true } } },
    });
    if (!userRole || !userRole.isActive) throw new NotFoundError('Active user-role assignment not found.');

    // Cannot revoke your own SUPER_ADMIN role
    if (userRole.userId === req.user.id && userRole.role.code === 'SUPER_ADMIN') {
      throw new BusinessRuleError('You cannot revoke your own Super Administrator role.', 'CANNOT_SELF_REVOKE_SUPER_ADMIN');
    }

    // Cannot remove last SUPER_ADMIN
    if (userRole.role.code === 'SUPER_ADMIN') {
      const count = await countActiveSuperAdmins();
      if (count <= 1) throw new BusinessRuleError(
        'Cannot revoke the last active Super Administrator role assignment.',
        'LAST_SUPER_ADMIN'
      );
    }

    await prisma.userRole.update({
      where: { id: userRoleId },
      data: { isActive: false, revokedAt: new Date() },
    });

    await writeAuthAudit({ userId: req.user.id, action: 'ROLE_REVOKED_FROM_USER',
      entityType: 'user', entityId: userRole.userId, ipAddress: req.ip,
      description: `Role "${userRole.role.code}" revoked from user ${userRole.userId}`,
      metadata: { roleCode: userRole.role.code, targetUserId: userRole.userId } });

    sendSuccess(res, null, 'Role revoked.');
  } catch (err) { next(err); }
}

export async function getUserRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { userId } = req.params as { userId: string };
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, deletedAt: true } });
    if (!user || user.deletedAt !== null) throw new NotFoundError('User not found.');

    const roles = await getUserRoleSummary(userId);
    sendSuccess(res, { userId, roles });
  } catch (err) { next(err); }
}

export async function getMyPermissions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AuthorizationError();
    const perms = req.userPermissions;
    if (!perms) throw new AuthorizationError();

    sendSuccess(res, {
      userId: req.user.id,
      roles: perms.roles,
      permissions: Array.from(perms.permissionCodes).sort(),
      scope: {
        zoneIds: perms.scope.zoneIds,
        blockIds: perms.scope.blockIds,
        cellIds: perms.scope.cellIds,
        departmentId: perms.scope.departmentId,
      },
    });
  } catch (err) { next(err); }
}
