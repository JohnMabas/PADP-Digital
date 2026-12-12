/**
 * tests/unit/rbac.service.test.ts
 *
 * Unit tests for the pure RBAC service functions that don't need a database.
 */

import {
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  hasRole,
  buildGeographicalFilter,
  isWithinScope,
  type UserPermissions,
  type GeographicalScope,
} from '../../src/modules/rbac/rbac.service';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePerms(
  permCodes: string[],
  roles: string[] = [],
  scope: Partial<GeographicalScope> = {}
): UserPermissions {
  return {
    userId: 'test-user-id',
    permissionCodes: new Set(permCodes),
    roles,
    scope: {
      zoneId: null, blockId: null, cellId: null, departmentId: null,
      zoneIds: null, blockIds: null, cellIds: null,
      ...scope,
    },
  };
}

// ---------------------------------------------------------------------------
// hasPermission
// ---------------------------------------------------------------------------

describe('hasPermission()', () => {
  it('returns true when the user holds the permission', () => {
    const perms = makePerms(['farmers.view', 'farmers.create']);
    expect(hasPermission(perms, 'farmers.view')).toBe(true);
  });

  it('returns false when the user does not hold the permission', () => {
    const perms = makePerms(['farmers.view']);
    expect(hasPermission(perms, 'farmers.create')).toBe(false);
  });

  it('returns false for an empty permission set', () => {
    const perms = makePerms([]);
    expect(hasPermission(perms, 'farmers.view')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// hasAnyPermission
// ---------------------------------------------------------------------------

describe('hasAnyPermission()', () => {
  it('returns true when the user holds at least one of the listed permissions', () => {
    const perms = makePerms(['farmers.view']);
    expect(hasAnyPermission(perms, ['farmers.view', 'farmers.create'])).toBe(true);
  });

  it('returns false when the user holds none of the listed permissions', () => {
    const perms = makePerms(['extension.view']);
    expect(hasAnyPermission(perms, ['farmers.view', 'farmers.create'])).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// hasAllPermissions
// ---------------------------------------------------------------------------

describe('hasAllPermissions()', () => {
  it('returns true when the user holds all listed permissions', () => {
    const perms = makePerms(['farmers.view', 'farmers.create', 'farmers.verify']);
    expect(hasAllPermissions(perms, ['farmers.view', 'farmers.create'])).toBe(true);
  });

  it('returns false when the user is missing any listed permission', () => {
    const perms = makePerms(['farmers.view']);
    expect(hasAllPermissions(perms, ['farmers.view', 'farmers.create'])).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// hasRole
// ---------------------------------------------------------------------------

describe('hasRole()', () => {
  it('returns true when the user holds the role', () => {
    const perms = makePerms([], ['SUPER_ADMIN', 'PROGRAMME_MANAGER']);
    expect(hasRole(perms, 'SUPER_ADMIN')).toBe(true);
  });

  it('returns false when the user does not hold the role', () => {
    const perms = makePerms([], ['REGISTRATION_OFFICER']);
    expect(hasRole(perms, 'SUPER_ADMIN')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// buildGeographicalFilter
// ---------------------------------------------------------------------------

describe('buildGeographicalFilter()', () => {
  it('returns an empty filter for institution-wide scope (zoneIds = null)', () => {
    const scope = makePerms([], [], { zoneIds: null }).scope;
    expect(buildGeographicalFilter(scope)).toEqual({});
  });

  it('returns id-in-empty for a user with no assignment', () => {
    const scope = makePerms([], [], { zoneIds: [], blockIds: [], cellIds: [] }).scope;
    expect(buildGeographicalFilter(scope)).toEqual({ id: { in: [] } });
  });

  it('filters by cellId when cellIds are set', () => {
    const scope = makePerms([], [], {
      zoneIds: ['z1'], blockIds: ['b1'], cellIds: ['c1', 'c2'],
    }).scope;
    expect(buildGeographicalFilter(scope)).toEqual({ cellId: { in: ['c1', 'c2'] } });
  });

  it('filters by blockId when only blockIds are set', () => {
    const scope = makePerms([], [], {
      zoneIds: ['z1'], blockIds: ['b1'], cellIds: null,
    }).scope;
    expect(buildGeographicalFilter(scope)).toEqual({ blockId: { in: ['b1'] } });
  });

  it('filters by zoneId when only zoneIds are set', () => {
    const scope = makePerms([], [], {
      zoneIds: ['z1'], blockIds: null, cellIds: null,
    }).scope;
    expect(buildGeographicalFilter(scope)).toEqual({ zoneId: { in: ['z1'] } });
  });
});

// ---------------------------------------------------------------------------
// isWithinScope
// ---------------------------------------------------------------------------

describe('isWithinScope()', () => {
  it('always returns true for institution-wide scope', () => {
    const scope = makePerms([], [], { zoneIds: null }).scope;
    expect(isWithinScope(scope, { zoneId: 'any-zone', cellId: 'any-cell' })).toBe(true);
  });

  it('returns false when user has no assignments', () => {
    const scope = makePerms([], [], { zoneIds: [], blockIds: [], cellIds: [] }).scope;
    expect(isWithinScope(scope, { zoneId: 'z1' })).toBe(false);
  });

  it('returns true when target cell is in user scope', () => {
    const scope = makePerms([], [], { zoneIds: ['z1'], blockIds: ['b1'], cellIds: ['c1'] }).scope;
    expect(isWithinScope(scope, { cellId: 'c1' })).toBe(true);
  });

  it('returns false when target cell is NOT in user scope', () => {
    const scope = makePerms([], [], { zoneIds: ['z1'], blockIds: ['b1'], cellIds: ['c1'] }).scope;
    expect(isWithinScope(scope, { cellId: 'c-other' })).toBe(false);
  });

  it('returns true when target zone is in user scope', () => {
    const scope = makePerms([], [], { zoneIds: ['z1'], blockIds: null, cellIds: null }).scope;
    expect(isWithinScope(scope, { zoneId: 'z1' })).toBe(true);
  });

  it('returns false when target zone is NOT in user scope', () => {
    const scope = makePerms([], [], { zoneIds: ['z1'], blockIds: null, cellIds: null }).scope;
    expect(isWithinScope(scope, { zoneId: 'z-other' })).toBe(false);
  });
});
