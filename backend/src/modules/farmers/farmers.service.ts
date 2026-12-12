/**
 * src/modules/farmers/farmers.service.ts
 *
 * Farmer registry — core service layer.
 *
 * Covers:
 *  - Farmer registration (with duplicate detection)
 *  - Farmer profile retrieval and listing
 *  - Farmer profile updates (with history)
 *  - Farmer deactivation / reactivation
 *  - Farmer verification workflow
 *  - Farmer history retrieval
 *  - Duplicate review resolution
 *
 * Rules (skills.md §7, Phase 5 spec §4–13):
 *  - All database writes happen inside Prisma transactions.
 *  - Geographical scope is enforced by the caller (controller → middleware).
 *  - Audit log entries are created inside the same transaction as the data change.
 *  - Personal data (national ID, phone) is never logged in AuditLog.metadata.
 *  - Self-verification is blocked: the registering officer cannot verify.
 */

import prisma from '../../config/database';
import { generateUniqueFarmerCode } from './farmers.code';
import { checkForDuplicates } from './farmers.duplicate';
import {
  NotFoundError,
  ConflictError,
  BusinessRuleError,
  AuthorizationError,
} from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma, VerificationStatus } from '@prisma/client';
import { logger } from '../../infrastructure/logging';

const svcLog = logger.child({ module: 'farmers.service' });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CreateFarmerInput {
  firstName: string;
  lastName: string;
  otherName?: string | null;
  gender?: string | null;
  dateOfBirth?: Date | null;
  phoneNumber?: string | null;
  alternativePhone?: string | null;
  email?: string | null;
  address?: string | null;
  nationalIdNumber?: string | null;
  profilePhotoUrl?: string | null;
  profilePhotoId?: string | null;
  cellId: string;
  villageId?: string | null;
  registrationStatus?: string;
  registrationDate?: Date | null;
  notes?: string | null;
  acknowledgeDuplicate?: boolean;
}

export interface UpdateFarmerInput {
  firstName?: string;
  lastName?: string;
  otherName?: string | null;
  gender?: string | null;
  dateOfBirth?: Date | null;
  phoneNumber?: string | null;
  alternativePhone?: string | null;
  email?: string | null;
  address?: string | null;
  nationalIdNumber?: string | null;
  profilePhotoUrl?: string | null;
  profilePhotoId?: string | null;
  cellId?: string;
  villageId?: string | null;
  notes?: string | null;
  changeReason?: string | null;
}

export interface FarmerQueryInput {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  farmerCode?: string;
  phoneNumber?: string;
  verificationStatus?: string;
  registrationStatus?: string;
  zoneId?: string;
  blockId?: string;
  cellId?: string;
  villageId?: string;
  groupId?: string;
  cropId?: string;
  isActive?: boolean;
  registrationDateFrom?: Date;
  registrationDateTo?: Date;
}

// ---------------------------------------------------------------------------
// Farmer select shapes
// ---------------------------------------------------------------------------

const farmerListSelect = {
  id: true,
  farmerCode: true,
  firstName: true,
  lastName: true,
  otherName: true,
  gender: true,
  phoneNumber: true,
  email: true,
  cellId: true,
  villageId: true,
  zoneId: true,
  blockId: true,
  verificationStatus: true,
  registrationStatus: true,
  registrationDate: true,
  isActive: true,
  createdAt: true,
  cell: { select: { id: true, name: true, blockId: true, block: { select: { id: true, name: true, zoneId: true } } } },
  village: { select: { id: true, name: true } },
} as const;

const farmerDetailSelect = {
  id: true,
  farmerCode: true,
  firstName: true,
  lastName: true,
  otherName: true,
  gender: true,
  dateOfBirth: true,
  phoneNumber: true,
  alternativePhone: true,
  email: true,
  address: true,
  nationalIdNumber: true,
  profilePhotoUrl: true,
  cellId: true,
  villageId: true,
  zoneId: true,
  blockId: true,
  verificationStatus: true,
  registrationStatus: true,
  registrationDate: true,
  isActive: true,
  notes: true,
  verifiedById: true,
  verifiedAt: true,
  registeredById: true,
  createdAt: true,
  updatedAt: true,
  cell: { select: { id: true, name: true, blockId: true, block: { select: { id: true, name: true, zoneId: true } } } },
  village: { select: { id: true, name: true } },
  verifiedBy: { select: { id: true, fullName: true } },
  registeredBy: { select: { id: true, fullName: true } },
} as const;

// ---------------------------------------------------------------------------
// registerFarmer
// ---------------------------------------------------------------------------

export async function registerFarmer(
  input: CreateFarmerInput,
  registeredById: string,
  scope: GeographicalScope
): Promise<{ farmer: object; duplicates: { hasExact: boolean; hasPossible: boolean; hasWeak: boolean; matches: object[] } }> {
  // Validate that the cellId is within the officer's scope
  const geoFilter = buildGeographicalFilter(scope);
  const cell = await prisma.cell.findFirst({
    where: { id: input.cellId, isActive: true, ...geoFilter },
    select: { id: true, blockId: true, block: { select: { zoneId: true } } },
  });

  if (!cell) {
    throw new AuthorizationError(
      'You do not have permission to register farmers in the selected cell, or the cell does not exist.'
    );
  }

  if (input.villageId) {
    const village = await prisma.village.findFirst({
      where: { id: input.villageId, cellId: input.cellId, isActive: true },
      select: { id: true },
    });
    if (!village) {
      throw new BusinessRuleError(
        'The selected village does not belong to the selected cell, or does not exist.'
      );
    }
  }

  // Run duplicate check outside transaction (read-only, fast)
  const duplicates = await checkForDuplicates(
    {
      firstName: input.firstName,
      lastName: input.lastName,
      nationalIdNumber: input.nationalIdNumber ?? undefined,
      phoneNumber: input.phoneNumber ?? undefined,
      alternativePhone: input.alternativePhone ?? undefined,
      cellId: input.cellId,
      villageId: input.villageId,
      dateOfBirth: input.dateOfBirth ?? undefined,
    },
    prisma
  );

  // Block on exact duplicates unless officer explicitly acknowledges
  if (duplicates.hasExact && !input.acknowledgeDuplicate) {
    throw new ConflictError(
      'An exact duplicate farmer record was detected. Review the existing records before proceeding.'
    );
  }

  // Create farmer and audit log in a single transaction
  const farmer = await prisma.$transaction(async (tx) => {
    const farmerCode = await generateUniqueFarmerCode(tx);

    const newFarmer = await tx.farmer.create({
      data: {
        farmerCode,
        firstName: input.firstName,
        lastName: input.lastName,
        otherName: input.otherName ?? null,
        gender: input.gender ?? null,
        dateOfBirth: input.dateOfBirth ?? null,
        phoneNumber: input.phoneNumber ?? null,
        alternativePhone: input.alternativePhone ?? null,
        email: input.email ?? null,
        address: input.address ?? null,
        nationalIdNumber: input.nationalIdNumber ?? null,
        profilePhotoUrl: input.profilePhotoUrl ?? null,
        profilePhotoId: input.profilePhotoId ?? null,
        cellId: input.cellId,
        villageId: input.villageId ?? null,
        zoneId: cell.block.zoneId,
        blockId: cell.blockId,
        registrationStatus: (input.registrationStatus ?? 'PENDING_REVIEW') as never,
        registrationDate: input.registrationDate ?? new Date(),
        registeredById,
        notes: input.notes ?? null,
      },
      select: farmerDetailSelect,
    });

    // Create DuplicateReview records for possible/weak matches
    if ((duplicates.hasPossible || duplicates.hasWeak) && duplicates.matches.length > 0) {
      for (const match of duplicates.matches) {
        const matchedFarmer = await tx.farmer.findUnique({
          where: { farmerCode: match.matchedFarmerCode },
          select: { id: true },
        });
        if (matchedFarmer) {
          await tx.duplicateReview.create({
            data: {
              farmerId: newFarmer.id,
              matchedFarmerId: matchedFarmer.id,
              matchType: match.matchType as never,
              matchedFields: match.matchedFields as string[],
              status: 'PENDING',
            },
          });
        }
      }
    }

    // Audit log
    await tx.auditLog.create({
      data: {
        userId: registeredById,
        action: 'FARMER_REGISTERED',
        entityType: 'Farmer',
        entityId: newFarmer.id,
        description: `Farmer ${newFarmer.farmerCode} registered by officer`,
        metadata: {
          farmerCode: newFarmer.farmerCode,
          cellId: input.cellId,
          registrationStatus: input.registrationStatus ?? 'PENDING_REVIEW',
          hasDuplicateWarning: duplicates.hasPossible || duplicates.hasWeak,
        } as Prisma.InputJsonValue,
      },
    });

    svcLog.info({ farmerId: newFarmer.id, farmerCode: newFarmer.farmerCode }, 'Farmer registered');
    return newFarmer;
  });

  return { farmer, duplicates };
}

// ---------------------------------------------------------------------------
// getFarmer
// ---------------------------------------------------------------------------

export async function getFarmer(farmerId: string, scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: farmerDetailSelect,
  });

  if (!farmer) {
    throw new NotFoundError('Farmer not found.');
  }

  return farmer;
}

// ---------------------------------------------------------------------------
// listFarmers
// ---------------------------------------------------------------------------

export async function listFarmers(
  query: FarmerQueryInput,
  scope: GeographicalScope
): Promise<{ farmers: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const geoFilter = buildGeographicalFilter(scope);

  const where: Prisma.FarmerWhereInput = {
    deletedAt: null,
    ...geoFilter,
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.verificationStatus
      ? { verificationStatus: query.verificationStatus as VerificationStatus }
      : {}),
    ...(query.registrationStatus
      ? { registrationStatus: query.registrationStatus as never }
      : {}),
    ...(query.farmerCode
      ? { farmerCode: { contains: query.farmerCode, mode: 'insensitive' } }
      : {}),
    ...(query.phoneNumber
      ? {
          OR: [
            { phoneNumber: { contains: query.phoneNumber } },
            { alternativePhone: { contains: query.phoneNumber } },
          ],
        }
      : {}),
    ...(query.cellId ? { cellId: query.cellId } : {}),
    ...(query.villageId ? { villageId: query.villageId } : {}),
    ...(query.zoneId ? { zoneId: query.zoneId } : {}),
    ...(query.blockId ? { blockId: query.blockId } : {}),
    ...(query.registrationDateFrom || query.registrationDateTo
      ? {
          registrationDate: {
            ...(query.registrationDateFrom ? { gte: query.registrationDateFrom } : {}),
            ...(query.registrationDateTo ? { lte: query.registrationDateTo } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { firstName: { contains: query.search, mode: 'insensitive' } },
            { lastName: { contains: query.search, mode: 'insensitive' } },
            { farmerCode: { contains: query.search, mode: 'insensitive' } },
            { otherName: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(query.groupId
      ? { groupMemberships: { some: { groupId: query.groupId, leftAt: null } } }
      : {}),
    ...(query.cropId
      ? { farms: { some: { farmCrops: { some: { cropId: query.cropId } } } } }
      : {}),
  };

  const sortField = query.sortBy ?? 'createdAt';
  const sortOrder = query.sortOrder ?? 'desc';

  const [farmers, total] = await prisma.$transaction([
    prisma.farmer.findMany({
      where,
      select: farmerListSelect,
      orderBy: { [sortField]: sortOrder },
      skip,
      take: pageSize,
    }),
    prisma.farmer.count({ where }),
  ]);

  return { farmers, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

// ---------------------------------------------------------------------------
// updateFarmer
// ---------------------------------------------------------------------------

export async function updateFarmer(
  farmerId: string,
  input: UpdateFarmerInput,
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  const existing = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: {
      id: true,
      cellId: true,
      farmerCode: true,
      firstName: true,
      lastName: true,
      phoneNumber: true,
      alternativePhone: true,
      email: true,
      address: true,
      notes: true,
      gender: true,
      dateOfBirth: true,
      otherName: true,
    },
  });

  if (!existing) throw new NotFoundError('Farmer not found.');

  // Validate new cellId if changing
  if (input.cellId && input.cellId !== existing.cellId) {
    const cell = await prisma.cell.findFirst({
      where: { id: input.cellId, isActive: true, ...geoFilter },
      select: { id: true, blockId: true, block: { select: { zoneId: true } } },
    });
    if (!cell) {
      throw new AuthorizationError(
        'You do not have permission to assign this cell, or the cell does not exist.'
      );
    }
  }

  // Track changed fields for history
  const changedFields: string[] = [];
  const previousValues: Record<string, unknown> = {};
  const piiFields = new Set(['phoneNumber', 'alternativePhone', 'email', 'nationalIdNumber']);

  const trackable = [
    'firstName', 'lastName', 'otherName', 'gender', 'phoneNumber',
    'alternativePhone', 'email', 'address', 'cellId', 'villageId', 'notes',
  ] as const;

  for (const field of trackable) {
    if (field in input && input[field] !== (existing as Record<string, unknown>)[field]) {
      changedFields.push(field);
      if (!piiFields.has(field)) {
        previousValues[field] = (existing as Record<string, unknown>)[field];
      }
    }
  }

  const updatedFarmer = await prisma.$transaction(async (tx) => {
    const updateData: Prisma.FarmerUpdateInput = {};

    if (input.firstName !== undefined) updateData.firstName = input.firstName;
    if (input.lastName !== undefined) updateData.lastName = input.lastName;
    if (input.otherName !== undefined) updateData.otherName = input.otherName;
    if (input.gender !== undefined) updateData.gender = input.gender;
    if (input.dateOfBirth !== undefined) updateData.dateOfBirth = input.dateOfBirth;
    if (input.phoneNumber !== undefined) updateData.phoneNumber = input.phoneNumber;
    if (input.alternativePhone !== undefined) updateData.alternativePhone = input.alternativePhone;
    if (input.email !== undefined) updateData.email = input.email;
    if (input.address !== undefined) updateData.address = input.address;
    if (input.nationalIdNumber !== undefined) updateData.nationalIdNumber = input.nationalIdNumber;
    if (input.profilePhotoUrl !== undefined) updateData.profilePhotoUrl = input.profilePhotoUrl;
    if (input.profilePhotoId !== undefined) updateData.profilePhotoId = input.profilePhotoId;
    if (input.notes !== undefined) updateData.notes = input.notes;

    if (input.cellId !== undefined) {
      updateData.cell = { connect: { id: input.cellId } };
      const newCell = await tx.cell.findUnique({
        where: { id: input.cellId },
        select: { blockId: true, block: { select: { zoneId: true } } },
      });
      if (newCell) {
        updateData.blockId = newCell.blockId;
        updateData.zoneId = newCell.block.zoneId;
      }
    }

    if (input.villageId !== undefined) {
      if (input.villageId) {
        updateData.village = { connect: { id: input.villageId } };
      } else {
        updateData.village = { disconnect: true };
      }
    }

    const farmer = await tx.farmer.update({
      where: { id: farmerId },
      data: updateData,
      select: farmerDetailSelect,
    });

    // Record history if fields changed
    if (changedFields.length > 0) {
      await tx.farmerHistory.create({
        data: {
          farmerId,
          changedById: updatedById,
          changedFields: changedFields as Prisma.InputJsonValue,
          previousValues: previousValues as Prisma.InputJsonValue,
          changeReason: input.changeReason ?? null,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'FARMER_UPDATED',
        entityType: 'Farmer',
        entityId: farmerId,
        description: `Farmer ${farmer.farmerCode} profile updated`,
        metadata: {
          farmerCode: farmer.farmerCode,
          changedFields,
          changeReason: input.changeReason ?? null,
        } as Prisma.InputJsonValue,
      },
    });

    return farmer;
  });

  return updatedFarmer;
}

// ---------------------------------------------------------------------------
// setFarmerActiveStatus
// ---------------------------------------------------------------------------

export async function setFarmerActiveStatus(
  farmerId: string,
  isActive: boolean,
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  const existing = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true, farmerCode: true, isActive: true },
  });

  if (!existing) throw new NotFoundError('Farmer not found.');

  const farmer = await prisma.$transaction(async (tx) => {
    const updated = await tx.farmer.update({
      where: { id: farmerId },
      data: {
        isActive,
        registrationStatus: (isActive ? 'ACTIVE' : 'INACTIVE') as never,
      },
      select: farmerListSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: isActive ? 'FARMER_REACTIVATED' : 'FARMER_DEACTIVATED',
        entityType: 'Farmer',
        entityId: farmerId,
        description: `Farmer ${existing.farmerCode} ${isActive ? 'reactivated' : 'deactivated'}`,
        metadata: { farmerCode: existing.farmerCode } as Prisma.InputJsonValue,
      },
    });

    return updated;
  });

  return farmer;
}

// ---------------------------------------------------------------------------
// verifyFarmer
// ---------------------------------------------------------------------------

export async function verifyFarmer(
  farmerId: string,
  decision: 'VERIFIED' | 'REJECTED' | 'REQUIRES_CORRECTION',
  verifiedById: string,
  scope: GeographicalScope,
  options?: {
    notes?: string | null;
    rejectionReason?: string | null;
    correctionNotes?: string | null;
  }
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);

  const existing = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true, farmerCode: true, registeredById: true, verificationStatus: true },
  });

  if (!existing) throw new NotFoundError('Farmer not found.');

  // Officers cannot verify their own registrations
  if (existing.registeredById === verifiedById) {
    throw new BusinessRuleError(
      'You cannot verify a farmer record that you registered. Another authorised officer must verify.'
    );
  }

  const newVerificationStatus: VerificationStatus =
    decision === 'VERIFIED' ? 'VERIFIED'
    : decision === 'REJECTED' ? 'REJECTED'
    : 'PENDING'; // REQUIRES_CORRECTION → back to PENDING

  const newRegistrationStatus =
    decision === 'VERIFIED' ? 'ACTIVE'
    : decision === 'REJECTED' ? 'INACTIVE'
    : 'PENDING_REVIEW';

  const farmer = await prisma.$transaction(async (tx) => {
    const updated = await tx.farmer.update({
      where: { id: farmerId },
      data: {
        verificationStatus: newVerificationStatus,
        registrationStatus: newRegistrationStatus as never,
        verifiedById: decision === 'VERIFIED' ? verifiedById : null,
        verifiedAt: decision === 'VERIFIED' ? new Date() : null,
      },
      select: farmerDetailSelect,
    });

    await tx.farmerHistory.create({
      data: {
        farmerId,
        changedById: verifiedById,
        changedFields: ['verificationStatus', 'registrationStatus'] as Prisma.InputJsonValue,
        previousValues: {
          verificationStatus: existing.verificationStatus,
        } as Prisma.InputJsonValue,
        changeReason:
          options?.notes ?? options?.rejectionReason ?? options?.correctionNotes ?? 'Verification decision',
      },
    });

    await tx.auditLog.create({
      data: {
        userId: verifiedById,
        action: `FARMER_${decision}`,
        entityType: 'Farmer',
        entityId: farmerId,
        description: `Farmer ${existing.farmerCode} verification decision: ${decision}`,
        metadata: {
          farmerCode: existing.farmerCode,
          decision,
          notes: options?.notes ?? null,
          rejectionReason: options?.rejectionReason ?? null,
          correctionNotes: options?.correctionNotes ?? null,
        } as Prisma.InputJsonValue,
      },
    });

    svcLog.info({ farmerId, decision, verifiedById }, 'Farmer verification decision recorded');
    return updated;
  });

  // Fire-and-forget notification — does not block or fail the response
  void (async () => {
    try {
      const verifier = await prisma.user.findUnique({
        where: { id: verifiedById },
        select: { email: true, fullName: true },
      });
      if (verifier?.email) {
        const { notifyFarmerVerificationApproved, notifyFarmerVerificationRejected } = await import('../notifications/notification.service');
        const f = farmer as { farmerCode: string; firstName: string; lastName: string };
        if (decision === 'VERIFIED') {
          await notifyFarmerVerificationApproved({
            officerUserId: verifiedById,
            officerEmail: verifier.email,
            officerName: verifier.fullName,
            farmerName: `${f.firstName} ${f.lastName}`,
            farmerCode: f.farmerCode,
            verifiedAt: new Date().toISOString(),
            farmerId,
          });
        } else {
          await notifyFarmerVerificationRejected({
            officerUserId: verifiedById,
            officerEmail: verifier.email,
            officerName: verifier.fullName,
            farmerName: `${f.firstName} ${f.lastName}`,
            farmerCode: f.farmerCode,
            reason: options?.rejectionReason ?? options?.correctionNotes ?? decision,
            requiresCorrection: decision === 'REQUIRES_CORRECTION',
            farmerId,
          });
        }
      }
    } catch (e) {
      svcLog.error({ e }, 'Notification error after farmer verification — ignored');
    }
  })();

  return farmer;
}

// ---------------------------------------------------------------------------
// getFarmerHistory
// ---------------------------------------------------------------------------

export async function getFarmerHistory(
  farmerId: string,
  scope: GeographicalScope,
  page = 1,
  pageSize = 20
): Promise<{ history: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const geoFilter = buildGeographicalFilter(scope);

  const farmer = await prisma.farmer.findFirst({
    where: { id: farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });

  if (!farmer) throw new NotFoundError('Farmer not found.');

  const skip = (page - 1) * pageSize;

  const [history, total] = await prisma.$transaction([
    prisma.farmerHistory.findMany({
      where: { farmerId },
      select: {
        id: true,
        changedFields: true,
        previousValues: true,
        changeReason: true,
        createdAt: true,
        changedById: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.farmerHistory.count({ where: { farmerId } }),
  ]);

  return { history, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

// ---------------------------------------------------------------------------
// resolveDuplicateReview
// ---------------------------------------------------------------------------

export async function resolveDuplicateReview(
  duplicateReviewId: string,
  resolution: 'CONFIRMED_DUPLICATE' | 'CONFIRMED_UNIQUE',
  reviewedById: string,
  scope: GeographicalScope,
  notes?: string | null
): Promise<object> {
  const review = await prisma.duplicateReview.findUnique({
    where: { id: duplicateReviewId },
    include: {
      farmer: { select: { farmerCode: true, cellId: true } },
    },
  });

  if (!review) throw new NotFoundError('Duplicate review record not found.');
  if (review.status !== 'PENDING') {
    throw new BusinessRuleError('This duplicate review has already been resolved.');
  }

  // Scope check: officer must be able to access the farmer's cell
  const geoFilter = buildGeographicalFilter(scope);
  if (review.farmer.cellId && Object.keys(geoFilter).length > 0) {
    const cell = await prisma.cell.findFirst({
      where: { id: review.farmer.cellId, ...geoFilter },
      select: { id: true },
    });
    if (!cell) {
      throw new AuthorizationError('You do not have permission to review this duplicate.');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const resolved = await tx.duplicateReview.update({
      where: { id: duplicateReviewId },
      data: {
        status: resolution as never,
        reviewedById,
        reviewedAt: new Date(),
        notes: notes ?? null,
      },
    });

    // If confirmed duplicate, flag the incoming farmer
    if (resolution === 'CONFIRMED_DUPLICATE') {
      await tx.farmer.update({
        where: { id: review.farmerId },
        data: { registrationStatus: 'FLAGGED' as never },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: reviewedById,
        action: 'DUPLICATE_REVIEW_RESOLVED',
        entityType: 'DuplicateReview',
        entityId: duplicateReviewId,
        description: `Duplicate review resolved: ${resolution}`,
        metadata: {
          farmerId: review.farmerId,
          matchedFarmerId: review.matchedFarmerId,
          resolution,
          notes: notes ?? null,
        } as Prisma.InputJsonValue,
      },
    });

    return resolved;
  });

  return updated;
}

// ---------------------------------------------------------------------------
// getDuplicateReviews
// ---------------------------------------------------------------------------

export async function getDuplicateReviews(
  scope: GeographicalScope,
  status?: string,
  page = 1,
  pageSize = 20
): Promise<{ reviews: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const geoFilter = buildGeographicalFilter(scope);
  const skip = (page - 1) * pageSize;

  const where: Prisma.DuplicateReviewWhereInput = {
    ...(status ? { status: status as never } : {}),
    farmer: { deletedAt: null, ...geoFilter },
  };

  const [reviews, total] = await prisma.$transaction([
    prisma.duplicateReview.findMany({
      where,
      select: {
        id: true,
        matchType: true,
        matchedFields: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
        matchedFarmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.duplicateReview.count({ where }),
  ]);

  return { reviews, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}
