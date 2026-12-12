/**
 * src/modules/rbac/rbac.routes.ts
 *
 * Routes for role, permission and user-role management.
 * All routes require authentication + system.manage_roles or system.manage_permissions.
 */

import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission, loadPermissionsMiddleware } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import {
  createRoleSchema, updateRoleSchema, roleIdParamSchema,
  assignPermissionSchema, rolePermissionParamSchema,
  assignUserRoleSchema, userRoleParamSchema, userIdParamSchema,
  listRolesQuerySchema, listPermissionsQuerySchema,
} from './rbac.validation';
import {
  listRoles, getRoleById, createRole, updateRole, deleteRole,
  listPermissions, assignPermissionToRole, removePermissionFromRole,
  assignRoleToUser, revokeRoleFromUser, getUserRoles, getMyPermissions,
} from './rbac.controller';

export const rbacRouter = Router();

// ---------------------------------------------------------------------------
// My permissions (any authenticated user)
// ---------------------------------------------------------------------------

rbacRouter.get(
  '/my-permissions',
  authenticate,
  loadPermissionsMiddleware(),
  getMyPermissions
);

// ---------------------------------------------------------------------------
// Roles — requires system.manage_roles
// ---------------------------------------------------------------------------

rbacRouter.get(
  '/roles',
  authenticate,
  requirePermission('system.manage_roles'),
  validate(listRolesQuerySchema, 'query'),
  listRoles
);

rbacRouter.get(
  '/roles/:roleId',
  authenticate,
  requirePermission('system.manage_roles'),
  validate(roleIdParamSchema, 'params'),
  getRoleById
);

rbacRouter.post(
  '/roles',
  authenticate,
  requirePermission('system.manage_roles'),
  validate(createRoleSchema, 'body'),
  createRole
);

rbacRouter.patch(
  '/roles/:roleId',
  authenticate,
  requirePermission('system.manage_roles'),
  validate(roleIdParamSchema, 'params'),
  validate(updateRoleSchema, 'body'),
  updateRole
);

rbacRouter.delete(
  '/roles/:roleId',
  authenticate,
  requirePermission('system.manage_roles'),
  validate(roleIdParamSchema, 'params'),
  deleteRole
);

// ---------------------------------------------------------------------------
// Permissions — requires system.manage_permissions
// ---------------------------------------------------------------------------

rbacRouter.get(
  '/permissions',
  authenticate,
  requirePermission('system.manage_permissions'),
  validate(listPermissionsQuerySchema, 'query'),
  listPermissions
);

// Assign a permission to a role
rbacRouter.post(
  '/roles/:roleId/permissions',
  authenticate,
  requirePermission('system.manage_permissions'),
  validate(roleIdParamSchema, 'params'),
  validate(assignPermissionSchema, 'body'),
  assignPermissionToRole
);

// Remove a permission from a role
rbacRouter.delete(
  '/roles/:roleId/permissions/:permissionId',
  authenticate,
  requirePermission('system.manage_permissions'),
  validate(rolePermissionParamSchema, 'params'),
  removePermissionFromRole
);

// ---------------------------------------------------------------------------
// User-role assignments — requires users.assign_role
// ---------------------------------------------------------------------------

rbacRouter.post(
  '/user-roles',
  authenticate,
  requirePermission('users.assign_role'),
  validate(assignUserRoleSchema, 'body'),
  assignRoleToUser
);

rbacRouter.delete(
  '/user-roles/:userRoleId',
  authenticate,
  requirePermission('users.assign_role'),
  validate(userRoleParamSchema, 'params'),
  revokeRoleFromUser
);

rbacRouter.get(
  '/users/:userId/roles',
  authenticate,
  requirePermission('users.view'),
  validate(userIdParamSchema, 'params'),
  getUserRoles
);
