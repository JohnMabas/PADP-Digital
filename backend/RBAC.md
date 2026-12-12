# PADP Digital — RBAC Architecture (Phase 4)

This document describes the Role-Based Access Control system, geographical permissions and security model.

---

## 1. Architecture overview

PADP Digital uses a two-layer permission system:

| Layer | Where stored | Purpose |
|---|---|---|
| `User.role` (StaffRole enum) | `users` table | Coarse-grained role for fast checks (e.g., "is ADMIN?") |
| `UserRole` assignments | `user_roles` table | Fine-grained, configurable role assignments with optional expiry |
| `Role` → `Permission` | `roles`, `permissions`, `role_permissions` tables | Granular permission codes loaded per request |

Every protected API request:
1. `authenticate` middleware validates the session and attaches `req.user`.
2. `requirePermission` / `requireRole` middleware loads the user's active `UserRole` assignments, collects all permission codes, and checks the required code.
3. The service layer uses `buildGeographicalFilter` to scope database queries.

**The frontend never makes security decisions. All authorisation is enforced on the backend.**

---

## 2. Permission codes

Permissions follow the format `{module}.{action}` — e.g. `farmers.verify`.

### Complete permission list (36 permissions)

| Module | Permissions |
|---|---|
| `users` | `view`, `create`, `update`, `deactivate`, `assign_role` |
| `organisation` | `view`, `create`, `update`, `manage_assignments` |
| `farmers` | `view`, `create`, `update`, `verify`, `deactivate` |
| `extension` | `view`, `create_visit`, `update_visit`, `assign_officer`, `manage_advisories` |
| `programmes` | `view`, `create`, `update`, `manage_beneficiaries` |
| `reports` | `view`, `export`, `view_institutional` |
| `notifications` | `view`, `manage` |
| `support` | `view`, `assign`, `respond`, `resolve` |
| `system` | `manage_roles`, `manage_permissions`, `view_audit_logs`, `manage_settings` |

> No permissions exist for Agricultural Input and Inventory Management — that module has been permanently removed from PADP Digital scope.

---

## 3. System roles

Nine system roles are seeded. All have `isSystem = true` and cannot be deleted through the API.

> **[REQUIRES PADP VALIDATION]** — role names and permission assignments are working placeholders. Confirm with PADP before production deployment.

| Role code | Key permissions |
|---|---|
| `SUPER_ADMIN` | All 36 permissions |
| `PROGRAMME_MANAGER` | Institution-wide dashboards, all reports, programme management |
| `DEPARTMENT_HEAD` | Departmental records, advisories, reports |
| `ZONAL_PROGRAMME_MANAGER` | Zone-scoped farmers, extension, programmes, reports |
| `REGISTRATION_OFFICER` | Farmer registration and verification |
| `EXTENSION_OFFICER` | Visits, queries, advisories within assigned scope |
| `MONITORING_OFFICER` | Read-only access to reports and records |
| `CUSTOMER_CARE` | Support ticket management |
| `FARMER` | Own notifications, support tickets, public reports |

---

## 4. Geographical access control

The geographical hierarchy: **Zone → Block → Cell → Village → Farmer**.

### How scope is determined

1. The user's `StaffAssignment` (most recent active record) defines their scope.
2. Institution-wide roles (`ADMIN`, `PROGRAMME_MANAGER`) bypass all restrictions.
3. The scope is built into a `GeographicalScope` object with `zoneIds`, `blockIds`, `cellIds`.
4. `buildGeographicalFilter(scope)` returns a Prisma WHERE fragment scoped to that geography.
5. `isWithinScope(scope, target)` validates that a specific resource is within the user's access area.

### Scope resolution rules

| Situation | Resulting scope |
|---|---|
| `ADMIN` or `PROGRAMME_MANAGER` role | Institution-wide (no restriction) |
| Active `StaffAssignment` with `cellId` | Cell-level scope |
| Active `StaffAssignment` with `blockId` only | Block-level scope |
| Active `StaffAssignment` with `zoneId` only | Zone-level scope |
| No active `StaffAssignment` | No access (empty arrays) |

### IDOR prevention

Accessing a record outside scope returns **403**, not 404 — this prevents revealing the existence of out-of-scope records.

---

## 5. Super administrator safeguards

| Protection | Behaviour |
|---|---|
| Cannot delete system roles | `isSystem = true` roles are protected from DELETE |
| Cannot deactivate last SUPER_ADMIN | Checked before deactivating SUPER_ADMIN role |
| Cannot remove last SUPER_ADMIN assignment | `countActiveSuperAdmins()` checked before revoke |
| Cannot self-assign roles | `userId === req.user.id` check in controller |
| Cannot revoke own SUPER_ADMIN | Explicit check in `revokeRoleFromUser` |
| Only SUPER_ADMIN can assign SUPER_ADMIN | `isSuperAdmin()` check in `assignRoleToUser` |

---

## 6. API endpoints

All endpoints under `/api/v1/rbac/`.

| Method | Path | Permission required | Description |
|---|---|---|---|
| `GET` | `/rbac/my-permissions` | Authenticated | Current user's roles and permissions |
| `GET` | `/rbac/roles` | `system.manage_roles` | List all roles |
| `GET` | `/rbac/roles/:roleId` | `system.manage_roles` | Role detail with permissions |
| `POST` | `/rbac/roles` | `system.manage_roles` | Create a new role |
| `PATCH` | `/rbac/roles/:roleId` | `system.manage_roles` | Update role name/description/status |
| `DELETE` | `/rbac/roles/:roleId` | `system.manage_roles` | Delete a non-system role |
| `GET` | `/rbac/permissions` | `system.manage_permissions` | List all permissions |
| `POST` | `/rbac/roles/:roleId/permissions` | `system.manage_permissions` | Assign permission to role |
| `DELETE` | `/rbac/roles/:roleId/permissions/:permissionId` | `system.manage_permissions` | Remove permission from role |
| `POST` | `/rbac/user-roles` | `users.assign_role` | Assign a role to a user |
| `DELETE` | `/rbac/user-roles/:userRoleId` | `users.assign_role` | Revoke a user-role assignment |
| `GET` | `/rbac/users/:userId/roles` | `users.view` | List a user's current roles |

---

## 7. Using the middleware in future routes

```typescript
import { authenticate } from '../common/middleware/authenticate';
import { requirePermission, requireGeographicalScope } from '../common/middleware/authorize';

// Require a single permission
router.get('/farmers', authenticate, requirePermission('farmers.view'), controller);

// Require any of several permissions
router.post('/visits', authenticate, requireAnyPermission(['extension.create_visit']), controller);

// Require a specific role
router.delete('/users/:id', authenticate, requireRole('SUPER_ADMIN'), controller);

// Geographical scope check on a route parameter
router.get('/farmers/:farmerId',
  authenticate,
  requirePermission('farmers.view'),
  requireGeographicalScope((req) => ({ cellId: req.params.farmerId })),
  controller
);

// Load permissions without enforcing — for multi-role routes
router.get('/dashboard', authenticate, loadPermissionsMiddleware(), dashboardController);
```

---

## 8. Audit logging

The following events are written to `audit_logs`:

| Event | Action code |
|---|---|
| Role created | `ROLE_CREATED` |
| Role updated | `ROLE_UPDATED` |
| Role deleted | `ROLE_DELETED` |
| Permission assigned to role | `PERMISSION_ASSIGNED_TO_ROLE` |
| Permission removed from role | `PERMISSION_REMOVED_FROM_ROLE` |
| Role assigned to user | `ROLE_ASSIGNED_TO_USER` |
| Role revoked from user | `ROLE_REVOKED_FROM_USER` |

Audit records include: `userId` (actor), `action`, `entityType`, `entityId`, `description`, `ipAddress`, and safe `metadata`. Passwords, tokens and secrets are never stored in audit records.

---

## 9. PADP institutional validation required

| Item | Status |
|---|---|
| Official role names (ZEO, ZPO, BEA, VEA etc.) | **[REQUIRES PADP VALIDATION]** |
| Which roles have cross-department access | **[REQUIRES PADP VALIDATION]** |
| Whether one user can hold multiple roles simultaneously | **[REQUIRES PADP VALIDATION]** |
| Official reporting lines (PM → ZPM → ZEO etc.) | **[REQUIRES PADP VALIDATION]** |
| Which roles can approve farmer verifications | **[REQUIRES PADP VALIDATION]** |
