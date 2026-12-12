/**
 * src/modules/rbac/rbac.validation.ts
 * Joi validation schemas for all RBAC admin endpoints.
 */

import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' }).required();

export const createRoleSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  code: Joi.string().trim().uppercase().pattern(/^[A-Z0-9_]+$/).min(2).max(50).required()
    .messages({ 'string.pattern.base': 'Role code must contain only uppercase letters, numbers and underscores.' }),
  description: Joi.string().trim().max(500).optional().allow(''),
  isSystem: Joi.boolean().default(false),
});

export const updateRoleSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional(),
  description: Joi.string().trim().max(500).optional().allow(''),
  isActive: Joi.boolean().optional(),
});

export const roleIdParamSchema = Joi.object({
  roleId: uuid,
});

export const assignPermissionSchema = Joi.object({
  permissionId: uuid,
});

export const rolePermissionParamSchema = Joi.object({
  roleId: uuid,
  permissionId: uuid,
});

export const assignUserRoleSchema = Joi.object({
  userId: uuid,
  roleId: uuid,
  expiresAt: Joi.date().iso().min('now').optional().allow(null),
  notes: Joi.string().trim().max(500).optional().allow(''),
});

export const userRoleParamSchema = Joi.object({
  userRoleId: uuid,
});

export const userIdParamSchema = Joi.object({
  userId: uuid,
});

export const listRolesQuerySchema = Joi.object({
  isActive: Joi.boolean().optional(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(50),
});

export const listPermissionsQuerySchema = Joi.object({
  module: Joi.string().trim().optional(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(100),
});
