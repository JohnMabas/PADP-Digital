/**
 * src/modules/extension/enquiries.service.ts
 *
 * Farmer enquiry management — Phase 6.
 */

import prisma from '../../config/database';
import { NotFoundError, BusinessRuleError, AuthorizationError } from '../../common/errors/AppError';
import { buildGeographicalFilter } from '../rbac/rbac.service';
import type { GeographicalScope } from '../rbac/rbac.service';
import type { Prisma } from '@prisma/client';
import { generateEnquiryRef } from './extension.ref';

const enqSelect = {
  id: true,
  enquiryRef: true,
  farmerId: true,
  farmId: true,
  submittedById: true,
  assignedToId: true,
  subject: true,
  description: true,
  category: true,
  priority: true,
  status: true,
  responseText: true,
  responseById: true,
  responseAt: true,
  resolutionNotes: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
  submittedBy: { select: { id: true, fullName: true } },
  assignedTo: { select: { id: true, fullName: true } },
} as const;

export interface CreateEnquiryInput {
  farmerId: string;
  farmId?: string | null;
  subject: string;
  description: string;
  category: string;
  priority?: string;
  assignedToId?: string | null;
}

export async function createEnquiry(
  input: CreateEnquiryInput,
  submittedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const farmer = await prisma.farmer.findFirst({
    where: { id: input.farmerId, deletedAt: null, ...geoFilter },
    select: { id: true },
  });
  if (!farmer) throw new AuthorizationError('Farmer not found within your authorised scope.');

  if (input.farmId) {
    const farm = await prisma.farm.findFirst({ where: { id: input.farmId, farmerId: input.farmerId }, select: { id: true } });
    if (!farm) throw new BusinessRuleError('Farm does not belong to this farmer.');
  }

  const enquiry = await prisma.$transaction(async (tx) => {
    const ref = await generateEnquiryRef(tx);
    const created = await tx.farmerEnquiry.create({
      data: {
        enquiryRef: ref,
        farmerId: input.farmerId,
        farmId: input.farmId ?? null,
        submittedById,
        assignedToId: input.assignedToId ?? null,
        subject: input.subject,
        description: input.description,
        category: input.category as never,
        priority: (input.priority ?? 'NORMAL') as never,
        status: input.assignedToId ? 'ASSIGNED' : ('OPEN' as never),
      },
      select: enqSelect,
    });

    if (input.assignedToId) {
      await tx.enquiryAssignmentHistory.create({
        data: {
          enquiryId: created.id,
          fromOfficerId: null,
          toOfficerId: input.assignedToId,
          assignedById: submittedById,
          notes: 'Initial assignment at creation',
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: submittedById,
        action: 'FARMER_ENQUIRY_CREATED',
        entityType: 'FarmerEnquiry',
        entityId: created.id,
        description: `Enquiry ${ref} created for farmer`,
        metadata: { enquiryRef: ref, farmerId: input.farmerId } as Prisma.InputJsonValue,
      },
    });

    return created;
  });

  return enquiry;
}

export async function getEnquiry(enquiryId: string, scope: GeographicalScope): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const enq = await prisma.farmerEnquiry.findFirst({
    where: { id: enquiryId, farmer: { deletedAt: null, ...geoFilter } },
    select: enqSelect,
  });
  if (!enq) throw new NotFoundError('Enquiry not found.');
  return enq;
}

export interface EnquiryQueryInput {
  page?: number;
  pageSize?: number;
  status?: string;
  priority?: string;
  category?: string;
  farmerId?: string;
  assignedToId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  search?: string;
}

export async function listEnquiries(
  query: EnquiryQueryInput,
  scope: GeographicalScope
): Promise<{ enquiries: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const geoFilter = buildGeographicalFilter(scope);

  const where: Prisma.FarmerEnquiryWhereInput = {
    farmer: { deletedAt: null, ...geoFilter },
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.priority ? { priority: query.priority as never } : {}),
    ...(query.category ? { category: query.category as never } : {}),
    ...(query.farmerId ? { farmerId: query.farmerId } : {}),
    ...(query.assignedToId ? { assignedToId: query.assignedToId } : {}),
    ...(query.dateFrom || query.dateTo ? {
      createdAt: {
        ...(query.dateFrom ? { gte: query.dateFrom } : {}),
        ...(query.dateTo ? { lte: query.dateTo } : {}),
      },
    } : {}),
    ...(query.search ? {
      OR: [
        { subject: { contains: query.search, mode: 'insensitive' } },
        { enquiryRef: { contains: query.search, mode: 'insensitive' } },
      ],
    } : {}),
  };

  const [enquiries, total] = await prisma.$transaction([
    prisma.farmerEnquiry.findMany({ where, select: enqSelect, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.farmerEnquiry.count({ where }),
  ]);

  return { enquiries, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function updateEnquiry(
  enquiryId: string,
  input: { subject?: string; description?: string; category?: string; priority?: string },
  updatedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.farmerEnquiry.findFirst({
    where: { id: enquiryId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, enquiryRef: true, status: true },
  });
  if (!existing) throw new NotFoundError('Enquiry not found.');
  if (existing.status === 'CLOSED' || existing.status === 'RESOLVED') {
    throw new BusinessRuleError('Cannot update a resolved or closed enquiry.');
  }

  const updateData: Prisma.FarmerEnquiryUpdateInput = {};
  if (input.subject !== undefined) updateData.subject = input.subject;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.category !== undefined) updateData.category = input.category as never;
  if (input.priority !== undefined) updateData.priority = input.priority as never;

  const updated = await prisma.$transaction(async (tx) => {
    const enq = await tx.farmerEnquiry.update({ where: { id: enquiryId }, data: updateData, select: enqSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'FARMER_ENQUIRY_UPDATED',
        entityType: 'FarmerEnquiry',
        entityId: enquiryId,
        description: `Enquiry ${existing.enquiryRef} updated`,
        metadata: { enquiryRef: existing.enquiryRef } as Prisma.InputJsonValue,
      },
    });
    return enq;
  });
  return updated;
}

export async function assignEnquiry(
  enquiryId: string,
  assignedToId: string,
  assignedById: string,
  scope: GeographicalScope,
  notes?: string | null
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.farmerEnquiry.findFirst({
    where: { id: enquiryId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, enquiryRef: true, assignedToId: true, status: true },
  });
  if (!existing) throw new NotFoundError('Enquiry not found.');

  const updated = await prisma.$transaction(async (tx) => {
    const newStatus = existing.status === 'OPEN' ? 'ASSIGNED' : existing.status;
    const enq = await tx.farmerEnquiry.update({
      where: { id: enquiryId },
      data: { assignedToId, status: newStatus as never },
      select: enqSelect,
    });

    await tx.enquiryAssignmentHistory.create({
      data: {
        enquiryId,
        fromOfficerId: existing.assignedToId ?? null,
        toOfficerId: assignedToId,
        assignedById,
        notes: notes ?? null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: assignedById,
        action: 'FARMER_ENQUIRY_ASSIGNED',
        entityType: 'FarmerEnquiry',
        entityId: enquiryId,
        description: `Enquiry ${existing.enquiryRef} assigned`,
        metadata: { enquiryRef: existing.enquiryRef, fromOfficerId: existing.assignedToId, toOfficerId: assignedToId } as Prisma.InputJsonValue,
      },
    });
    return enq;
  });
  return updated;
}

export async function respondToEnquiry(
  enquiryId: string,
  responseText: string,
  respondedById: string,
  scope: GeographicalScope,
  resolutionNotes?: string | null
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.farmerEnquiry.findFirst({
    where: { id: enquiryId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, enquiryRef: true },
  });
  if (!existing) throw new NotFoundError('Enquiry not found.');

  const updated = await prisma.$transaction(async (tx) => {
    const enq = await tx.farmerEnquiry.update({
      where: { id: enquiryId },
      data: {
        responseText,
        responseById: respondedById,
        responseAt: new Date(),
        status: 'RESPONDED' as never,
        ...(resolutionNotes ? { resolutionNotes } : {}),
      },
      select: enqSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: respondedById,
        action: 'FARMER_ENQUIRY_RESPONDED',
        entityType: 'FarmerEnquiry',
        entityId: enquiryId,
        description: `Response recorded for enquiry ${existing.enquiryRef}`,
        metadata: { enquiryRef: existing.enquiryRef } as Prisma.InputJsonValue,
      },
    });
    return enq;
  });
  return updated;
}

export async function resolveEnquiry(
  enquiryId: string,
  resolutionNotes: string,
  resolvedById: string,
  scope: GeographicalScope
): Promise<object> {
  const geoFilter = buildGeographicalFilter(scope);
  const existing = await prisma.farmerEnquiry.findFirst({
    where: { id: enquiryId, farmer: { deletedAt: null, ...geoFilter } },
    select: { id: true, enquiryRef: true },
  });
  if (!existing) throw new NotFoundError('Enquiry not found.');

  const updated = await prisma.$transaction(async (tx) => {
    const enq = await tx.farmerEnquiry.update({
      where: { id: enquiryId },
      data: { status: 'RESOLVED' as never, resolutionNotes, resolvedAt: new Date() },
      select: enqSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: resolvedById,
        action: 'FARMER_ENQUIRY_RESOLVED',
        entityType: 'FarmerEnquiry',
        entityId: enquiryId,
        description: `Enquiry ${existing.enquiryRef} resolved`,
        metadata: { enquiryRef: existing.enquiryRef } as Prisma.InputJsonValue,
      },
    });
    return enq;
  });
  return updated;
}
