/**
 * src/modules/extension/advisories.service.ts
 *
 * Agricultural advisory management — Phase 6.
 */

import prisma from '../../config/database';
import { NotFoundError, BusinessRuleError } from '../../common/errors/AppError';
import type { Prisma } from '@prisma/client';
import { generateAdvisoryRef, generateAdvisorySlug } from './extension.ref';

const advSelect = {
  id: true,
  advisoryRef: true,
  authorId: true,
  title: true,
  slug: true,
  content: true,
  language: true,
  category: true,
  topic: true,
  targetCrop: true,
  targetZones: true,
  targetAudience: true,
  mediaUrl: true,
  lifecycleStatus: true,
  status: true,
  publishedAt: true,
  expiresAt: true,
  reviewedById: true,
  reviewedAt: true,
  rejectionReason: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, fullName: true } },
  reviewer: { select: { id: true, fullName: true } },
} as const;

export interface CreateAdvisoryInput {
  title: string;
  content: string;
  category?: string | null;
  language?: string;
  topic?: string | null;
  targetCrop?: string | null;
  targetZones?: string[] | null;
  targetAudience?: string | null;
  mediaUrl?: string | null;
  expiresAt?: Date | null;
}

export async function createAdvisory(input: CreateAdvisoryInput, authorId: string): Promise<object> {
  const advisory = await prisma.$transaction(async (tx) => {
    const ref = generateAdvisoryRef();
    const slug = generateAdvisorySlug(input.title);
    const created = await tx.advisory.create({
      data: {
        advisoryRef: ref,
        authorId,
        title: input.title,
        slug,
        content: input.content,
        language: input.language ?? 'en',
        category: input.category ? (input.category as never) : null,
        topic: input.topic ?? null,
        targetCrop: input.targetCrop ?? null,
        targetZones: input.targetZones ?? [],
        targetAudience: input.targetAudience ?? null,
        mediaUrl: input.mediaUrl ?? null,
        expiresAt: input.expiresAt ?? null,
        lifecycleStatus: 'DRAFT',
        status: 'DRAFT',
      },
      select: advSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: authorId,
        action: 'ADVISORY_CREATED',
        entityType: 'Advisory',
        entityId: created.id,
        description: `Advisory "${created.title}" created as DRAFT`,
        metadata: { advisoryRef: ref } as Prisma.InputJsonValue,
      },
    });
    return created;
  });
  return advisory;
}

export async function getAdvisory(advisoryId: string): Promise<object> {
  const adv = await prisma.advisory.findUnique({ where: { id: advisoryId }, select: advSelect });
  if (!adv) throw new NotFoundError('Advisory not found.');
  return adv;
}

export interface AdvisoryQueryInput {
  page?: number;
  pageSize?: number;
  status?: string;
  category?: string;
  language?: string;
  search?: string;
  includeExpired?: boolean;
}

export async function listAdvisories(query: AdvisoryQueryInput): Promise<{ advisories: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const now = new Date();
  const where: Prisma.AdvisoryWhereInput = {
    ...(query.status ? { lifecycleStatus: query.status as never } : {}),
    ...(query.category ? { category: query.category as never } : {}),
    ...(query.language ? { language: query.language } : {}),
    ...(query.search ? { title: { contains: query.search, mode: 'insensitive' } } : {}),
    ...(!query.includeExpired ? {
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    } : {}),
  };

  const [advisories, total] = await prisma.$transaction([
    prisma.advisory.findMany({ where, select: advSelect, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.advisory.count({ where }),
  ]);
  return { advisories, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function updateAdvisory(
  advisoryId: string,
  input: Partial<CreateAdvisoryInput>,
  updatedById: string
): Promise<object> {
  const existing = await prisma.advisory.findUnique({
    where: { id: advisoryId },
    select: { id: true, authorId: true, lifecycleStatus: true, title: true },
  });
  if (!existing) throw new NotFoundError('Advisory not found.');
  if (existing.lifecycleStatus === 'PUBLISHED' || existing.lifecycleStatus === 'APPROVED') {
    throw new BusinessRuleError('Cannot edit a published or approved advisory. Archive it first.');
  }

  const updateData: Prisma.AdvisoryUpdateInput = {};
  if (input.title !== undefined) { updateData.title = input.title; updateData.slug = generateAdvisorySlug(input.title); }
  if (input.content !== undefined) updateData.content = input.content;
  if (input.category !== undefined) updateData.category = input.category ? (input.category as never) : null;
  if (input.language !== undefined) updateData.language = input.language ?? 'en';
  if (input.topic !== undefined) updateData.topic = input.topic;
  if (input.targetCrop !== undefined) updateData.targetCrop = input.targetCrop;
  if (input.targetZones !== undefined) updateData.targetZones = input.targetZones ?? [];
  if (input.targetAudience !== undefined) updateData.targetAudience = input.targetAudience;
  if (input.mediaUrl !== undefined) updateData.mediaUrl = input.mediaUrl;
  if (input.expiresAt !== undefined) updateData.expiresAt = input.expiresAt ?? undefined;

  const updated = await prisma.$transaction(async (tx) => {
    const adv = await tx.advisory.update({ where: { id: advisoryId }, data: updateData, select: advSelect });
    await tx.auditLog.create({
      data: {
        userId: updatedById,
        action: 'ADVISORY_UPDATED',
        entityType: 'Advisory',
        entityId: advisoryId,
        description: `Advisory "${existing.title}" updated`,
        metadata: {} as Prisma.InputJsonValue,
      },
    });
    return adv;
  });
  return updated;
}

export async function submitForReview(advisoryId: string, submittedById: string): Promise<object> {
  const existing = await prisma.advisory.findUnique({
    where: { id: advisoryId },
    select: { id: true, lifecycleStatus: true, title: true },
  });
  if (!existing) throw new NotFoundError('Advisory not found.');
  if (existing.lifecycleStatus !== 'DRAFT' && existing.lifecycleStatus !== 'REJECTED') {
    throw new BusinessRuleError(`Only DRAFT or REJECTED advisories can be submitted for review. Current status: ${existing.lifecycleStatus}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const adv = await tx.advisory.update({
      where: { id: advisoryId },
      data: { lifecycleStatus: 'PENDING_REVIEW' },
      select: advSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: submittedById,
        action: 'ADVISORY_SUBMITTED_FOR_REVIEW',
        entityType: 'Advisory',
        entityId: advisoryId,
        description: `Advisory "${existing.title}" submitted for review`,
        metadata: {} as Prisma.InputJsonValue,
      },
    });
    return adv;
  });
  return updated;
}

export async function reviewAdvisory(
  advisoryId: string,
  decision: 'APPROVED' | 'REJECTED',
  reviewedById: string,
  rejectionReason?: string | null,
  _notes?: string | null
): Promise<object> {
  const existing = await prisma.advisory.findUnique({
    where: { id: advisoryId },
    select: { id: true, authorId: true, lifecycleStatus: true, title: true },
  });
  if (!existing) throw new NotFoundError('Advisory not found.');
  if (existing.lifecycleStatus !== 'PENDING_REVIEW') {
    throw new BusinessRuleError('Only advisories with PENDING_REVIEW status can be reviewed.');
  }
  if (existing.authorId === reviewedById) {
    throw new BusinessRuleError('The author cannot review their own advisory.');
  }
  if (decision === 'REJECTED' && !rejectionReason) {
    throw new BusinessRuleError('A rejection reason is required when rejecting an advisory.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const adv = await tx.advisory.update({
      where: { id: advisoryId },
      data: {
        lifecycleStatus: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        reviewedById,
        reviewedAt: new Date(),
        rejectionReason: decision === 'REJECTED' ? (rejectionReason ?? null) : null,
      },
      select: advSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: reviewedById,
        action: 'ADVISORY_REVIEWED',
        entityType: 'Advisory',
        entityId: advisoryId,
        description: `Advisory "${existing.title}" ${decision}`,
        metadata: { decision, rejectionReason: rejectionReason ?? null } as Prisma.InputJsonValue,
      },
    });
    return adv;
  });
  return updated;
}

export async function publishAdvisory(advisoryId: string, publishedById: string, publishedAt?: Date | null): Promise<object> {
  const existing = await prisma.advisory.findUnique({
    where: { id: advisoryId },
    select: { id: true, lifecycleStatus: true, title: true },
  });
  if (!existing) throw new NotFoundError('Advisory not found.');
  if (existing.lifecycleStatus !== 'APPROVED') {
    throw new BusinessRuleError('Only APPROVED advisories can be published.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const now = publishedAt ?? new Date();
    const adv = await tx.advisory.update({
      where: { id: advisoryId },
      data: { lifecycleStatus: 'PUBLISHED', status: 'PUBLISHED', publishedAt: now },
      select: advSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: publishedById,
        action: 'ADVISORY_PUBLISHED',
        entityType: 'Advisory',
        entityId: advisoryId,
        description: `Advisory "${existing.title}" published`,
        metadata: { publishedAt: now.toISOString() } as Prisma.InputJsonValue,
      },
    });
    return adv;
  });
  return updated;
}

export async function archiveAdvisory(advisoryId: string, archivedById: string): Promise<object> {
  const existing = await prisma.advisory.findUnique({
    where: { id: advisoryId },
    select: { id: true, lifecycleStatus: true, title: true },
  });
  if (!existing) throw new NotFoundError('Advisory not found.');

  const updated = await prisma.$transaction(async (tx) => {
    const adv = await tx.advisory.update({
      where: { id: advisoryId },
      data: { lifecycleStatus: 'ARCHIVED', status: 'ARCHIVED' },
      select: advSelect,
    });
    await tx.auditLog.create({
      data: {
        userId: archivedById,
        action: 'ADVISORY_ARCHIVED',
        entityType: 'Advisory',
        entityId: advisoryId,
        description: `Advisory "${existing.title}" archived`,
        metadata: {} as Prisma.InputJsonValue,
      },
    });
    return adv;
  });
  return updated;
}
