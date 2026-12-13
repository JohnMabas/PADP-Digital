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
  // Extension services — coarse permissions (Phase 2, kept for backward compat)
  // -------------------------------------------------------------------------
  { module: 'extension', action: 'view',              code: 'extension.view',              name: 'View extension records',    description: 'View visits, queries and advisories within scope' },
  { module: 'extension', action: 'create_visit',      code: 'extension.create_visit',      name: 'Record extension visits',   description: 'Record new extension field visits' },
  { module: 'extension', action: 'update_visit',      code: 'extension.update_visit',      name: 'Update extension visits',   description: 'Update extension visit records' },
  { module: 'extension', action: 'assign_officer',    code: 'extension.assign_officer',    name: 'Assign extension officers', description: 'Assign extension officers to cells and blocks' },
  { module: 'extension', action: 'manage_advisories', code: 'extension.manage_advisories', name: 'Manage advisories',         description: 'Create, publish and archive agricultural advisories' },

  // -------------------------------------------------------------------------
  // Extension services — granular permissions (Phase 6)
  // -------------------------------------------------------------------------
  // Visits
  { module: 'extension.visits', action: 'view',     code: 'extension.visits.view',     name: 'View extension visits',     description: 'View extension visit records within authorised scope' },
  { module: 'extension.visits', action: 'create',   code: 'extension.visits.create',   name: 'Create extension visits',   description: 'Create new extension visit records' },
  { module: 'extension.visits', action: 'update',   code: 'extension.visits.update',   name: 'Update extension visits',   description: 'Update extension visit details and status' },
  { module: 'extension.visits', action: 'complete', code: 'extension.visits.complete', name: 'Complete extension visits', description: 'Mark extension visits as completed' },
  // Observations
  { module: 'extension.observations', action: 'view',   code: 'extension.observations.view',   name: 'View field observations',   description: 'View field observation records within scope' },
  { module: 'extension.observations', action: 'create', code: 'extension.observations.create', name: 'Create field observations', description: 'Record new field observations during visits' },
  { module: 'extension.observations', action: 'update', code: 'extension.observations.update', name: 'Update field observations', description: 'Update existing field observation records' },
  // Recommendations
  { module: 'extension.recommendations', action: 'view',   code: 'extension.recommendations.view',   name: 'View recommendations',   description: 'View extension recommendations within scope' },
  { module: 'extension.recommendations', action: 'create', code: 'extension.recommendations.create', name: 'Create recommendations', description: 'Create extension recommendations for farmers' },
  { module: 'extension.recommendations', action: 'update', code: 'extension.recommendations.update', name: 'Update recommendations', description: 'Update recommendation details and status' },
  // Enquiries
  { module: 'extension.enquiries', action: 'view',    code: 'extension.enquiries.view',    name: 'View farmer enquiries',    description: 'View farmer enquiries within authorised scope' },
  { module: 'extension.enquiries', action: 'create',  code: 'extension.enquiries.create',  name: 'Register farmer enquiries', description: 'Register new enquiries on behalf of farmers' },
  { module: 'extension.enquiries', action: 'assign',  code: 'extension.enquiries.assign',  name: 'Assign farmer enquiries',  description: 'Assign and reassign enquiries to officers' },
  { module: 'extension.enquiries', action: 'respond', code: 'extension.enquiries.respond', name: 'Respond to farmer enquiries', description: 'Record responses and resolve farmer enquiries' },
  // Advisories
  { module: 'extension.advisories', action: 'view',    code: 'extension.advisories.view',    name: 'View advisories',       description: 'View agricultural advisories within scope' },
  { module: 'extension.advisories', action: 'create',  code: 'extension.advisories.create',  name: 'Create advisories',     description: 'Create draft agricultural advisories' },
  { module: 'extension.advisories', action: 'review',  code: 'extension.advisories.review',  name: 'Review advisories',     description: 'Review and approve or reject submitted advisories' },
  { module: 'extension.advisories', action: 'approve', code: 'extension.advisories.approve', name: 'Approve advisories',    description: 'Approve advisories for publication' },
  { module: 'extension.advisories', action: 'publish', code: 'extension.advisories.publish', name: 'Publish advisories',    description: 'Publish approved advisories to target audience' },
  // Follow-ups
  { module: 'extension.followups', action: 'view',   code: 'extension.followups.view',   name: 'View follow-ups',   description: 'View extension follow-up records within scope' },
  { module: 'extension.followups', action: 'create', code: 'extension.followups.create', name: 'Create follow-ups', description: 'Schedule new extension follow-ups' },
  { module: 'extension.followups', action: 'update', code: 'extension.followups.update', name: 'Update follow-ups', description: 'Update, reschedule or complete follow-ups' },
  // Reports
  { module: 'extension.reports', action: 'view', code: 'extension.reports.view', name: 'View extension reports', description: 'View extension service analytics and reports' },

  // -------------------------------------------------------------------------
  // Programme management — coarse permissions (Phase 2, kept for backward compat)
  // -------------------------------------------------------------------------
  { module: 'programmes', action: 'view',                code: 'programmes.view',                name: 'View programmes',              description: 'View programme records within authorised scope' },
  { module: 'programmes', action: 'create',              code: 'programmes.create',              name: 'Create programmes',            description: 'Create new institutional programmes' },
  { module: 'programmes', action: 'update',              code: 'programmes.update',              name: 'Update programmes',            description: 'Update programme details and status' },
  { module: 'programmes', action: 'manage_beneficiaries',code: 'programmes.manage_beneficiaries',name: 'Manage beneficiaries',         description: 'Enrol and manage programme beneficiaries' },

  // -------------------------------------------------------------------------
  // Programme management — granular permissions (Phase 7)
  // -------------------------------------------------------------------------
  { module: 'programmes', action: 'submit_review',    code: 'programmes.submit_review',    name: 'Submit programme for review',    description: 'Submit a programme draft for approval' },
  { module: 'programmes', action: 'approve',          code: 'programmes.approve',          name: 'Approve programmes',             description: 'Approve a submitted programme' },
  { module: 'programmes', action: 'reject',           code: 'programmes.reject',           name: 'Reject programmes',              description: 'Reject a submitted programme' },
  { module: 'programmes', action: 'activate',         code: 'programmes.activate',         name: 'Activate programmes',            description: 'Activate an approved programme' },
  { module: 'programmes', action: 'pause',            code: 'programmes.pause',            name: 'Pause programmes',               description: 'Pause an active programme' },
  { module: 'programmes', action: 'complete',         code: 'programmes.complete',         name: 'Complete programmes',            description: 'Mark a programme as completed' },
  // Eligibility
  { module: 'programmes.eligibility', action: 'view',     code: 'programmes.eligibility.view',     name: 'View eligibility criteria',   description: 'View programme eligibility criteria' },
  { module: 'programmes.eligibility', action: 'manage',   code: 'programmes.eligibility.manage',   name: 'Manage eligibility criteria', description: 'Create and update eligibility criteria' },
  { module: 'programmes.eligibility', action: 'evaluate', code: 'programmes.eligibility.evaluate', name: 'Evaluate eligibility',        description: 'Evaluate farmer eligibility for a programme' },
  // Applications
  { module: 'programmes.applications', action: 'view',    code: 'programmes.applications.view',    name: 'View applications',           description: 'View programme applications' },
  { module: 'programmes.applications', action: 'create',  code: 'programmes.applications.create',  name: 'Create applications',         description: 'Submit applications for farmers' },
  { module: 'programmes.applications', action: 'review',  code: 'programmes.applications.review',  name: 'Review applications',         description: 'Review submitted applications' },
  { module: 'programmes.applications', action: 'approve', code: 'programmes.applications.approve', name: 'Approve applications',         description: 'Approve programme applications' },
  { module: 'programmes.applications', action: 'reject',  code: 'programmes.applications.reject',  name: 'Reject applications',         description: 'Reject programme applications' },
  // Beneficiaries
  { module: 'programmes.beneficiaries', action: 'view',   code: 'programmes.beneficiaries.view',   name: 'View beneficiaries',          description: 'View programme beneficiaries' },
  { module: 'programmes.beneficiaries', action: 'create', code: 'programmes.beneficiaries.create', name: 'Register beneficiaries',      description: 'Register farmers as programme beneficiaries' },
  { module: 'programmes.beneficiaries', action: 'update', code: 'programmes.beneficiaries.update', name: 'Update beneficiaries',        description: 'Update beneficiary details' },
  { module: 'programmes.beneficiaries', action: 'verify', code: 'programmes.beneficiaries.verify', name: 'Verify beneficiaries',        description: 'Verify or reject programme beneficiaries' },
  // Activities
  { module: 'programmes.activities', action: 'view',   code: 'programmes.activities.view',   name: 'View activities',              description: 'View programme activities' },
  { module: 'programmes.activities', action: 'create', code: 'programmes.activities.create', name: 'Create activities',            description: 'Create programme activities' },
  { module: 'programmes.activities', action: 'update', code: 'programmes.activities.update', name: 'Update activities',            description: 'Update programme activity details' },
  { module: 'programmes.attendance', action: 'manage', code: 'programmes.attendance.manage', name: 'Manage attendance',            description: 'Record and update activity attendance' },
  { module: 'programmes.outcomes',   action: 'manage', code: 'programmes.outcomes.manage',   name: 'Manage outcomes',              description: 'Record and update programme outcomes' },
  // Reports
  { module: 'programmes.reports', action: 'view',   code: 'programmes.reports.view',   name: 'View programme reports',    description: 'View programme analytics and reports' },
  { module: 'programmes.reports', action: 'export', code: 'programmes.reports.export', name: 'Export programme reports',  description: 'Export programme report data' },

  // -------------------------------------------------------------------------
  // Reports
  // -------------------------------------------------------------------------
  { module: 'reports', action: 'view',                code: 'reports.view',                name: 'View reports',               description: 'View operational reports within authorised scope' },
  { module: 'reports', action: 'export',              code: 'reports.export',              name: 'Export reports',             description: 'Export report data to CSV or other formats' },
  { module: 'reports', action: 'view_institutional',  code: 'reports.view_institutional',  name: 'View institution-wide reports', description: 'View reports across all zones and departments' },

  // -------------------------------------------------------------------------
  // Notifications — Phase 8
  // -------------------------------------------------------------------------
  { module: 'notifications', action: 'view_own',           code: 'notifications.view_own',           name: 'View own notifications',         description: 'View own in-app notifications' },
  { module: 'notifications', action: 'mark_read',          code: 'notifications.mark_read',          name: 'Mark notifications read',        description: 'Mark own notifications as read or archived' },
  { module: 'notifications', action: 'manage_preferences', code: 'notifications.manage_preferences', name: 'Manage notification preferences', description: 'Update own notification channel preferences' },
  { module: 'notifications', action: 'view_all',           code: 'notifications.view_all',           name: 'View all notifications',         description: 'View any users notifications (admin)' },
  { module: 'notifications', action: 'manage',             code: 'notifications.manage',             name: 'Manage notifications',           description: 'Create and manage institutional notifications' },
  { module: 'notifications', action: 'admin',              code: 'notifications.admin',              name: 'Notifications admin',            description: 'Full notification system administration' },
  { module: 'email_deliveries', action: 'view',            code: 'email_deliveries.view',            name: 'View email deliveries',          description: 'View email delivery tracking records' },
  { module: 'email_deliveries', action: 'retry',           code: 'email_deliveries.retry',           name: 'Retry email deliveries',         description: 'Trigger manual retry of failed email deliveries' },

  // -------------------------------------------------------------------------
  // USSD Integration — Phase 12
  // -------------------------------------------------------------------------
  { module: 'ussd', action: 'view_sessions',       code: 'ussd.view_sessions',       name: 'View USSD sessions',          description: 'View USSD session records and analytics' },
  { module: 'ussd', action: 'view_registrations',  code: 'ussd.view_registrations',  name: 'View USSD registrations',     description: 'View USSD farmer registration requests' },
  { module: 'ussd', action: 'review_registration', code: 'ussd.review_registration', name: 'Review USSD registrations',   description: 'Review and approve USSD farmer registration requests' },
  { module: 'ussd', action: 'admin',               code: 'ussd.admin',               name: 'USSD administration',         description: 'Full USSD administration access' },

  // -------------------------------------------------------------------------
  // AI and Multilingual Services — Phase 11
  // -------------------------------------------------------------------------
  { module: 'ai', action: 'use',                 code: 'ai.use',                 name: 'Use AI features',               description: 'Access AI agricultural and platform assistants' },
  { module: 'ai', action: 'translate',            code: 'ai.translate',            name: 'Use AI translation',            description: 'Translate content using AI' },
  { module: 'ai', action: 'search',               code: 'ai.search',               name: 'Use AI search',                 description: 'Use AI-assisted search' },
  { module: 'ai', action: 'summarize_advisory',   code: 'ai.summarize_advisory',   name: 'Summarize advisories',          description: 'Generate AI summaries of agricultural advisories' },
  { module: 'ai', action: 'view_conversations',   code: 'ai.view_conversations',   name: 'View own AI conversations',     description: 'View own AI conversation history' },
  { module: 'ai', action: 'view_usage',           code: 'ai.view_usage',           name: 'View own AI usage',             description: 'View own AI usage statistics' },
  { module: 'ai', action: 'admin_usage',          code: 'ai.admin_usage',          name: 'View all AI usage',             description: 'View institution-wide AI usage and costs' },
  { module: 'ai', action: 'admin_settings',       code: 'ai.admin_settings',       name: 'Manage AI settings',            description: 'Configure AI limits and feature flags' },
  { module: 'ai.knowledge', action: 'view',       code: 'ai.knowledge.view',       name: 'View knowledge sources',        description: 'View approved AI knowledge sources' },
  { module: 'ai.knowledge', action: 'create',     code: 'ai.knowledge.create',     name: 'Create knowledge sources',      description: 'Create draft AI knowledge sources' },
  { module: 'ai.knowledge', action: 'approve',    code: 'ai.knowledge.approve',    name: 'Approve knowledge sources',     description: 'Approve and publish AI knowledge sources' },
  { module: 'ai.advisory_draft', action: 'review', code: 'ai.advisory_draft.review', name: 'Review AI advisory drafts',  description: 'Approve or reject AI-generated advisory drafts' },

  // -------------------------------------------------------------------------
  // Media — Phase 10 (Cloudinary)
  // -------------------------------------------------------------------------
  { module: 'media', action: 'upload',         code: 'media.upload',         name: 'Upload media',          description: 'Upload images and media to Cloudinary' },
  { module: 'media', action: 'view',           code: 'media.view',           name: 'View media',            description: 'View media records and metadata' },
  { module: 'media', action: 'delete',         code: 'media.delete',         name: 'Delete media',          description: 'Delete own media records' },
  { module: 'media', action: 'delete_any',     code: 'media.delete_any',     name: 'Delete any media',      description: 'Delete any media record (admin)' },
  { module: 'media', action: 'manage',         code: 'media.manage',         name: 'Manage media',          description: 'Upload, replace and delete media for any resource' },
  { module: 'media', action: 'view_sensitive', code: 'media.view_sensitive', name: 'View sensitive media',  description: 'View private/restricted media records' },

  // -------------------------------------------------------------------------
  // Analytics and Reporting — Phase 9
  // -------------------------------------------------------------------------
  { module: 'analytics', action: 'dashboard',  code: 'analytics.dashboard',  name: 'View analytics dashboard', description: 'View role-scoped analytics dashboard' },
  { module: 'analytics', action: 'farmers',    code: 'analytics.farmers',    name: 'View farmer analytics',    description: 'View farmer registry analytics and statistics' },
  { module: 'analytics', action: 'extension',  code: 'analytics.extension',  name: 'View extension analytics', description: 'View extension service analytics and statistics' },
  { module: 'analytics', action: 'programmes', code: 'analytics.programmes', name: 'View programme analytics', description: 'View programme and beneficiary analytics' },
  { module: 'analytics', action: 'geography',  code: 'analytics.geography',  name: 'View geographical analytics', description: 'View geographical distribution analytics' },
  { module: 'analytics', action: 'kpi',        code: 'analytics.kpi',        name: 'View KPI metrics',         description: 'View performance indicator metrics' },
  { module: 'reports',   action: 'view',       code: 'reports.view',         name: 'View reports',             description: 'View operational reports within authorised scope' },
  { module: 'reports',   action: 'export',     code: 'reports.export',       name: 'Export reports',           description: 'Export report data to CSV or Excel format' },
  { module: 'reports',   action: 'export_sensitive', code: 'reports.export_sensitive', name: 'Export sensitive reports', description: 'Export reports containing restricted personal data' },
  { module: 'reports',   action: 'view_institutional', code: 'reports.view_institutional', name: 'View institution-wide reports', description: 'View reports across all zones and departments' },
  { module: 'reports',   action: 'history',    code: 'reports.history',      name: 'View report history',      description: 'View report export history' },

  // -------------------------------------------------------------------------
  // Customer care / support — Phase 13 (extends legacy Phase 2 support permissions)
  // -------------------------------------------------------------------------
  { module: 'support', action: 'view',    code: 'support.view',    name: 'View support tickets',   description: 'View assigned support tickets' },
  { module: 'support', action: 'assign',  code: 'support.assign',  name: 'Assign support tickets', description: 'Assign and escalate support tickets' },
  { module: 'support', action: 'respond', code: 'support.respond', name: 'Respond to tickets',     description: 'Post responses and internal notes on tickets' },
  { module: 'support', action: 'resolve', code: 'support.resolve', name: 'Resolve support tickets', description: 'Mark tickets resolved or closed' },
  // Phase 13 — granular customer care permissions
  { module: 'support', action: 'create',         code: 'support.create',         name: 'Create support tickets',       description: 'Create customer care tickets on behalf of farmers' },
  { module: 'support', action: 'view_all',        code: 'support.view_all',        name: 'View all tickets',             description: 'View all customer care tickets institution-wide' },
  { module: 'support', action: 'escalate',        code: 'support.escalate',        name: 'Escalate tickets',             description: 'Escalate tickets to supervisors or departments' },
  { module: 'support', action: 'reopen',          code: 'support.reopen',          name: 'Reopen tickets',               description: 'Reopen resolved or closed tickets' },
  { module: 'support', action: 'close',           code: 'support.close',           name: 'Close tickets',                description: 'Mark tickets closed' },
  { module: 'support', action: 'manage_config',   code: 'support.manage_config',   name: 'Manage support configuration', description: 'Manage ticket categories and SLA configurations' },
  { module: 'support', action: 'view_internal',   code: 'support.view_internal',   name: 'View internal notes',          description: 'View staff-only internal notes on tickets' },
  { module: 'support', action: 'attach',          code: 'support.attach',          name: 'Upload ticket attachments',    description: 'Upload supporting files to customer care tickets' },
  { module: 'support', action: 'analytics',       code: 'support.analytics',       name: 'View support analytics',       description: 'View customer care dashboard and analytics' },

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
      // Legacy coarse
      'extension.view', 'extension.assign_officer', 'extension.manage_advisories',
      // Phase 6 granular
      'extension.visits.view', 'extension.visits.create', 'extension.visits.update', 'extension.visits.complete',
      'extension.observations.view', 'extension.observations.create', 'extension.observations.update',
      'extension.recommendations.view', 'extension.recommendations.create', 'extension.recommendations.update',
      'extension.enquiries.view', 'extension.enquiries.create', 'extension.enquiries.assign', 'extension.enquiries.respond',
      'extension.advisories.view', 'extension.advisories.create', 'extension.advisories.review', 'extension.advisories.approve', 'extension.advisories.publish',
      'extension.followups.view', 'extension.followups.create', 'extension.followups.update',
      'extension.reports.view',
      'programmes.view', 'programmes.create', 'programmes.update', 'programmes.manage_beneficiaries',
      'programmes.submit_review', 'programmes.approve', 'programmes.reject', 'programmes.activate', 'programmes.pause', 'programmes.complete',
      'programmes.eligibility.view', 'programmes.eligibility.manage', 'programmes.eligibility.evaluate',
      'programmes.applications.view', 'programmes.applications.create', 'programmes.applications.review', 'programmes.applications.approve', 'programmes.applications.reject',
      'programmes.beneficiaries.view', 'programmes.beneficiaries.create', 'programmes.beneficiaries.update', 'programmes.beneficiaries.verify',
      'programmes.activities.view', 'programmes.activities.create', 'programmes.activities.update',
      'programmes.attendance.manage', 'programmes.outcomes.manage',
      'programmes.reports.view', 'programmes.reports.export',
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
      // Legacy coarse permissions
      'extension.view', 'extension.create_visit', 'extension.update_visit', 'extension.manage_advisories',
      // Phase 6 granular permissions
      'extension.visits.view', 'extension.visits.create', 'extension.visits.update', 'extension.visits.complete',
      'extension.observations.view', 'extension.observations.create', 'extension.observations.update',
      'extension.recommendations.view', 'extension.recommendations.create', 'extension.recommendations.update',
      'extension.enquiries.view', 'extension.enquiries.create', 'extension.enquiries.assign', 'extension.enquiries.respond',
      'extension.advisories.view', 'extension.advisories.create',
      'extension.followups.view', 'extension.followups.create', 'extension.followups.update',
      'extension.reports.view',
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
