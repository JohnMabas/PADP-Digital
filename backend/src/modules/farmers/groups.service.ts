/**
 * src/modules/farmers/groups.service.ts
 *
 * Farmer group membership management service.
 *
 * Rules (Phase 5 spec §10):
 *  - A farmer may belong to one or more groups.
 *  - Duplicate active memberships in the same group are blocked.
 *  - Membership dates are recorded.
 *  - Geographical scope is enforced: group must be in officer's scope.
 */

import prisma from '../../config/database';
import {
  NotFoundError,
  ConflictError,
  BusinessRuleError,
} from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';

export interface AddMembershipInput {
  groupId: string;
  role?: string;
  joinedAt?: Date | null;
}

const membershipSelect = {
  id: true,
  groupId: true,
  farmerId: true,
  role: true,
  joinedAt: true,
  leftAt: true,
  createdAt: true,
  updatedAt: true,
  group: { select: { id: true, name: true, cellId: true, cell: { select: { name: true } } } },
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
} as const;

// ---------------------------------------------------------------------------
// addGroupMembership
// ---------------------------------------------------------------------------

export async function addGroupMembership(
  farmerId: string,
  input: AddMembershipInput,
  createdById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  // Farmer must be in scope
  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, isActive: true, ...geoFilter },
    select: { id: true, farmerCode: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found within your authorised scope.');

  // Group must exist and be in officer's geographical scope
  const group = await prisma.farmerGroup.findFirst({
    where: { id: input.groupId, isActive: true, ...geoFilter },
    select: { id: true, name: true },
  });
  if (!group) throw new NotFoundError('Farmer group not found within your authorised scope.');

  // Check for existing active membership in this group
  const activeMembership = await prisma.farmerGroupMember.findFirst({
    where: { farmerId, groupId: input.groupId, leftAt: null },
    select: { id: true },
  });
  if (activeMembership) {
    throw new ConflictError(
      'This farmer is already an active member of this group.'
    );
  }

  const membership = await prisma.$transaction(async (tx) => {
    const created = await tx.farmerGroupMember.create({
      data: {
        farmerId,
        groupId: input.groupId,
        role: (input.role ?? 'MEMBER') as never,
        joinedAt: input.joinedAt ?? new Date(),
        createdById,
      },
      select: membershipSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: createdById,
        action: 'GROUP_MEMBERSHIP_ADDED',
        entityType: 'FarmerGroupMember',
        entityId: created.id,
        description: `Farmer ${farmer.farmerCode} added to group ${group.name}`,
        metadata: { farmerId, groupId: input.groupId, role: input.role ?? 'MEMBER' },
      },
    });

    return created;
  });

  return membership;
}

// ---------------------------------------------------------------------------
// removeGroupMembership
// ---------------------------------------------------------------------------

export async function removeGroupMembership(
  farmerId: string,
  groupMemberId: string,
  removedById: string,
  scope: GeographicalScope,
  options?: { leftAt?: Date | null; reason?: string | null }
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true, farmerCode: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found within your authorised scope.');

  const membership = await prisma.farmerGroupMember.findFirst({
    where: { id: groupMemberId, farmerId },
    select: { id: true, leftAt: true, groupId: true, group: { select: { name: true } } },
  });
  if (!membership) throw new NotFoundError('Group membership record not found.');
  if (membership.leftAt !== null) {
    throw new BusinessRuleError('This membership has already ended.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.farmerGroupMember.update({
      where: { id: groupMemberId },
      data: { leftAt: options?.leftAt ?? new Date() },
      select: membershipSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: removedById,
        action: 'GROUP_MEMBERSHIP_REMOVED',
        entityType: 'FarmerGroupMember',
        entityId: groupMemberId,
        description: `Farmer ${farmer.farmerCode} removed from group ${membership.group.name}`,
        metadata: {
          farmerId,
          groupId: membership.groupId,
          reason: options?.reason ?? null,
        },
      },
    });

    return result;
  });

  return updated;
}

// ---------------------------------------------------------------------------
// listFarmerGroups
// ---------------------------------------------------------------------------

export async function listFarmerGroups(
  farmerId: string,
  scope: GeographicalScope
): Promise<object[]> {
  const geoFilter = buildGeographicalFilter(scope);

  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new NotFoundError('Farmer not found.');

  return prisma.farmerGroupMember.findMany({
    where: { farmerId },
    select: membershipSelect,
    orderBy: { joinedAt: 'desc' },
  });
}
