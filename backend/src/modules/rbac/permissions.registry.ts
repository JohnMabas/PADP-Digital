/**
 * src/modules/rbac/permissions.registry.ts
 *
 * Defines every system permission and the initial role definitions.
 *
 * Rules:
 *  - Permission codes follow the pattern: "{module}.{action}"
 *  - Permissions are grouped by module for readability.
 *  - No permissions for Agricultural Input / Inventory — module removed from scope.
 *  - System roles (isSystem: true) cannot be deleted through the admin API.
 *  - Role names marked [REQUIRES PADP VALIDATION] must be confirmed before production.
 *
 * This registry is used by:
 *  1. prisma/seed.ts — to seed initial permissions and roles into the database.
 *  2. rbac.service.ts — as the canonical permission code reference.
 *  3. authorize middleware — to look up permission codes by name.
 */

// ---------------------------------------------------------------------------
// Permission definitions
// ---------------------------------------------------------------------------

export interface PermissionDef {
  code: string;
  name: string;
  description: string;
  module: string;
  action: string;
}

export const PERMISSIONS: PermissionDef[] = [
  // -------------------------------------------------------------------------
  // User management
  // -------------------------------------------------------------------------
  { module: 'users', action: 'view',          code: 'users.view',          name: 'View users',           description: 'View user accounts and profiles' },
  { module: 'users', action: 'create',        code: 'users.create',        name: 'Create users',         description: 'Create new user accounts' },
  { module: 'users', action: 'update',        code: 'users.update',        name: 'Update users',         description: 'Update user account details' },
  { module: 'users', action: 'deactivate',    code: 'users.deactivate',    name: 'Deactivate users',     description: 'Activate or deactivate user accounts' },
  { module: 'users', action: 'assign_role',   code: 'users.assign_role',   name: 'Assign user roles',    description: 'Assign or revoke roles from users' },

  // -------------------------------------------------------------------------
  // Organisation management
  // -------------------------------------------------------------------------
  { module: 'organisation', action: 'view',               code: 'organisation.view',               name: 'View organisation',          description: 'View departments, zones, blocks and cells' },
  { module: 'organisation', action: 'create',             code: 'organisation.create',             name: 'Create organisation records', description: 'Create departments, zones, blocks, cells and villages' },
  { module: 'organisation', action: 'update',             code: 'organisation.update',             name: 'Update organisation records', description: 'Update geographical and departmental records' },
  { module: 'organisation', action: 'manage_assignments', code: 'organisation.manage_assignments', name: 'Manage staff assignments',    description: 'Create and modify staff geographical assignments' },

  // -------------------------------------------------------------------------
  // Farmer registry
  // -------------------------------------------------------------------------
  { module: 'farmers', action: 'view',       code: 'farmers.view',       name: 'View farmers',       description: 'View farmer profiles within authorised scope' },
  { module: 'farmers', action: 'create',     code: 'farmers.create',     name: 'Register farmers',   description: 'Register new farmer profiles' },
  { module: 'farmers', action: 'update',     code: 'farmers.update',     name: 'Update farmers',     description: 'Update farmer profile information' },
  { module: 'farmers', action: 'verify',     code: 'farmers.verify',     name: 'Verify farmers',     description: 'Approve or reject farmer verification' },
  { module: 'farmers', action: 'deactivate', code: 'farmers.deactivate', name: 'Deactivate farmers', description: 'Deactivate or reinstate farmer profiles' },

  // -------------------------------------------------------------------------
  // Extension services
  // -------------------------------------------------------------------------
  { module: 'extension', action: 'view',              code: 'extension.view',              name: 'View extension records',    description: 'View visits, queries and advisories within scope' },
  { module: 'extension', action: 'create_visit',      code: 'extension.create_visit',      name: 'Record extension visits',   description: 'Record new extension field visits' },
  { module: 'extension', action: 'update_visit',      code: 'extension.update_visit',      name: 'Update extension visits',   description: 'Update extension visit records' },
  { module: 'extension', action: 'assign_officer',    code: 'extension.assign_officer',    name: 'Assign extension officers', description: 'Assign extension officers to cells and blocks' },
  { module: 'extension', action: 'manage_advisories', code: 'extension.manage_advisories', name: 'Manage advisories',         description: 'Create, publish and archive agricultural advisories' },

  // -------------------------------------------------------------------------
  // Programme management
  // -------------------------------------------------------------------------
  { module: 'programmes', action: 'view',                code: 'programmes.view',                name: 'View programmes',              description: 'View programme records within authorised scope' },
  { module: 'programmes', action: 'create',              code: 'programmes.create',              name: 'Create programmes',            description: 'Create new institutional programmes' },
  { module: 'programmes', action: 'update',              code: 'programmes.update',              name: 'Update programmes',            description: 'Update programme details and status' },
  { module: 'programmes', action: 'manage_beneficiaries',code: 'programmes.manage_beneficiaries',name: 'Manage beneficiaries',         description: 'Enrol and manage programme beneficiaries' },

  // -------------------------------------------------------------------------
  // Reports
  // -------------------------------------------------------------------------
  { module: 'reports', action: 'view',                code: 'reports.view',                name: 'View reports',               description: 'View operational reports within authorised scope' },
  { module: 'reports', action: 'export',              code: 'reports.export',              name: 'Export reports',             description: 'Export report data to CSV or other formats' },
  { module: 'reports', action: 'view_institutional',  code: 'reports.view_institutional',  name: 'View institution-wide reports', description: 'View reports across all zones and departments' },

  // -------------------------------------------------------------------------
  // Notifications
  // -------------------------------------------------------------------------
  { module: 'notifications', action: 'view',   code: 'notifications.view',   name: 'View notifications',   description: 'View own notifications' },
  { module: 'notifications', action: 'manage', code: 'notifications.manage', name: 'Manage notifications', description: 'Send and manage institutional notifications' },

  // -------------------------------------------------------------------------
  // Customer care / support
  // -------------------------------------------------------------------------
  { module: 'support', action: 'view',    code: 'support.view',    name: 'View support tickets',   description: 'View assigned support tickets' },
  { module: 'support', action: 'assign',  code: 'support.assign',  name: 'Assign support tickets', description: 'Assign and escalate support tickets' },
  { module: 'support', action: 'respond', code: 'support.respond', name: 'Respond to tickets',     description: 'Post responses and internal notes on tickets' },
  { module: 'support', action: 'resolve', code: 'support.resolve', name: 'Resolve support tickets', description: 'Mark tickets resolved or closed' },

  // -------------------------------------------------------------------------
  // System administration
  // -------------------------------------------------------------------------
  { module: 'system', action: 'manage_roles',       code: 'system.manage_roles',       name: 'Manage roles',         description: 'Create, update and deactivate roles' },
  { module: 'system', action: 'manage_permissions', code: 'system.manage_permissions', name: 'Manage permissions',   description: 'Assign and remove permissions from roles' },
  { module: 'system', action: 'view_audit_logs',    code: 'system.view_audit_logs',    name: 'View audit logs',      description: 'View the institutional audit log' },
  { module: 'system', action: 'manage_settings',    code: 'system.manage_settings',    name: 'Manage system settings', description: 'Configure platform-wide settings' },
];

// ---------------------------------------------------------------------------
// Initial system role definitions
// [REQUIRES PADP VALIDATION] — confirm official titles before production
// ---------------------------------------------------------------------------

export interface RoleDef {
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[]; // permission codes
}

export const SYSTEM_ROLES: RoleDef[] = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Administrator',
    description: 'Full system access. Manages users, roles, permissions and all configuration. Protected from deletion.',
    isSystem: true,
    permissions: PERMISSIONS.map((p) => p.code), // all permissions
  },
  {
    code: 'PROGRAMME_MANAGER',
    name: 'Programme Manager',
    description: 'Institution-wide oversight. Dashboards, cross-department reports and programme management. [REQUIRES PADP VALIDATION]',
    isSystem: true,
    permissions: [
      'users.view',
      'organisation.view', 'organisation.manage_assignments',
      'farmers.view', 'farmers.create', 'farmers.update', 'farmers.verify',
      'extension.view', 'extension.assign_officer', 'extension.manage_advisories',
      'programmes.view', 'programmes.create', 'programmes.update', 'programmes.manage_beneficiaries',
      'reports.view', 'reports.export', 'reports.view_institutional',
      'notifications.view', 'notifications.manage',
      'support.view', 'support.assign',
      'system.view_audit_logs',
    ],
  },
  {
    code: 'DEPARTMENT_HEAD',
    name: 'Department Head',
    description: 'Department-scoped management. Manages records within their assigned department. [REQUIRES PADP VALIDATION]',
    isSystem: true,
    permissions: [
      'users.view',
      'organisation.view',
      'farmers.view',
      'extension.view', 'extension.manage_advisories',
      'programmes.view', 'programmes.manage_beneficiaries',
      'reports.view', 'reports.export',
      'notifications.view',
      'support.view',
    ],
  },
  {
    code: 'ZONAL_PROGRAMME_MANAGER',
    name: 'Zonal Programme Manager',
    description: 'Zone-scoped supervision of ZEO and ZPO operations. [REQUIRES PADP VALIDATION]',
    isSystem: true,
    permissions: [
      'organisation.view',
      'farmers.view', 'farmers.create', 'farmers.update', 'farmers.verify',
      'extension.view', 'extension.assign_officer',
      'programmes.view', 'programmes.manage_beneficiaries',
      'reports.view', 'reports.export',
      'notifications.view',
      'support.view',
    ],
  },
  {
    code: 'REGISTRATION_OFFICER',
    name: 'Registration Officer',
    description: 'Registers and verifies farmer profiles. Access scoped to assigned cell/block.',
    isSystem: true,
    permissions: [
      'organisation.view',
      'farmers.view', 'farmers.create', 'farmers.update', 'farmers.verify',
      'notifications.view',
      'support.view',
    ],
  },
  {
    code: 'EXTENSION_OFFICER',
    name: 'Extension Officer',
    description: 'Records field visits, queries and advisories within assigned scope. Covers AEO, BEA, VEA roles. [REQUIRES PADP VALIDATION]',
    isSystem: true,
    permissions: [
      'organisation.view',
      'farmers.view',
      'extension.view', 'extension.create_visit', 'extension.update_visit', 'extension.manage_advisories',
      'notifications.view',
      'support.view', 'support.respond',
    ],
  },
  {
    code: 'MONITORING_OFFICER',
    name: 'Monitoring Officer',
    description: 'Read-only access to reports and records within assigned scope.',
    isSystem: true,
    permissions: [
      'organisation.view',
      'farmers.view',
      'extension.view',
      'programmes.view',
      'reports.view', 'reports.export',
      'notifications.view',
    ],
  },
  {
    code: 'CUSTOMER_CARE',
    name: 'Customer Care Officer',
    description: 'Manages farmer support tickets.',
    isSystem: true,
    permissions: [
      'farmers.view',
      'notifications.view',
      'support.view', 'support.assign', 'support.respond', 'support.resolve',
    ],
  },
  {
    code: 'FARMER',
    name: 'Farmer',
    description: 'Access to own profile, own applications and published information only.',
    isSystem: true,
    permissions: [
      'notifications.view',
      'support.view',
      'reports.view',
    ],
  },
];

// ---------------------------------------------------------------------------
// Helper: look up a permission code
// ---------------------------------------------------------------------------

export function getPermissionCode(module: string, action: string): string {
  return `${module}.${action}`;
}

export const PERM = Object.fromEntries(
  PERMISSIONS.map((p) => [p.code.replace('.', '_').toUpperCase(), p.code])
) as Record<string, string>;
