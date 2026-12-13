/**
 * src/modules/customercare/cc.services.ts
 * Message, category, SLA config, attachment, and analytics — Phase 13.
 */
import prisma from '../../config/database';
import { NotFoundError, BusinessRuleError } from '../../common/errors/AppError';
import { uploadBuffer, deleteAsset, folderFor } from '../media/cloudinary.service';
import type { Prisma } from '@prisma/client';

// =============================================================================
// MESSAGES
// =============================================================================

export async function addMessage(ticketId: string, content: string, messageType: string, authorId: string, canViewInternal: boolean): Promise<object> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');

  const isInternal = messageType === 'STAFF_INTERNAL_NOTE' || messageType === 'DEPARTMENT_RESPONSE';
  if (isInternal && !canViewInternal) throw new BusinessRuleError('You do not have permission to add internal notes.');

  return prisma.customerCareMessage.create({
    data: { ticketId, authorId, content, messageType: messageType as never },
    select: { id: true, ticketId: true, content: true, messageType: true, createdAt: true, author: { select: { id: true, fullName: true } } },
  });
}

export async function getMessages(ticketId: string, includeInternal: boolean): Promise<object[]> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');

  const where: Prisma.CustomerCareMessageWhereInput = {
    ticketId,
    ...(!includeInternal ? { messageType: { notIn: ['STAFF_INTERNAL_NOTE'] } } : {}),
  };
  return prisma.customerCareMessage.findMany({ where, orderBy: { createdAt: 'asc' }, select: { id: true, ticketId: true, content: true, messageType: true, createdAt: true, author: { select: { id: true, fullName: true } } } });
}

// =============================================================================
// CATEGORIES
// =============================================================================

export async function listCategories(): Promise<object[]> {
  return prisma.customerCareCategory.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
}

export async function createCategory(name: string, description: string | null): Promise<object> {
  const existing = await prisma.customerCareCategory.findUnique({ where: { name }, select: { id: true } });
  if (existing) throw new BusinessRuleError(`Category "${name}" already exists.`);
  return prisma.customerCareCategory.create({ data: { name, description: description ?? null } });
}

export async function updateCategory(categoryId: string, input: { name?: string; description?: string | null; isActive?: boolean }): Promise<object> {
  const cat = await prisma.customerCareCategory.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!cat) throw new NotFoundError('Category not found.');
  return prisma.customerCareCategory.update({ where: { id: categoryId }, data: { ...(input.name !== undefined ? { name: input.name } : {}), ...(input.description !== undefined ? { description: input.description } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}) } });
}

// =============================================================================
// SLA CONFIGURATION
// =============================================================================

export async function listSLAConfigs(): Promise<object[]> {
  return prisma.customerCareSLAConfig.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
}

export async function createSLAConfig(input: { priority?: string | null; categoryId?: string | null; responseTargetMinutes: number; resolutionTargetMinutes: number }): Promise<object> {
  return prisma.customerCareSLAConfig.create({ data: { priority: input.priority ?? null, categoryId: input.categoryId ?? null, responseTargetMinutes: input.responseTargetMinutes, resolutionTargetMinutes: input.resolutionTargetMinutes } });
}

export async function updateSLAConfig(configId: string, input: { responseTargetMinutes?: number; resolutionTargetMinutes?: number; isActive?: boolean }): Promise<object> {
  const cfg = await prisma.customerCareSLAConfig.findUnique({ where: { id: configId }, select: { id: true } });
  if (!cfg) throw new NotFoundError('SLA configuration not found.');
  return prisma.customerCareSLAConfig.update({ where: { id: configId }, data: input });
}

// =============================================================================
// ATTACHMENTS
// =============================================================================

export async function addAttachment(ticketId: string, file: Express.Multer.File, uploadedById: string): Promise<object> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');

  const cldResult = await uploadBuffer(file.buffer, file.mimetype, file.originalname, {
    folder: folderFor('OTHER'),
    purpose: 'OTHER',
  });

  return prisma.$transaction(async (tx) => {
    const att = await tx.customerCareAttachment.create({
      data: { ticketId, uploadedById, publicId: cldResult.publicId, secureUrl: cldResult.secureUrl, format: cldResult.format, bytes: cldResult.bytes, originalFilename: file.originalname },
      select: { id: true, ticketId: true, secureUrl: true, format: true, bytes: true, originalFilename: true, createdAt: true },
    });
    await tx.auditLog.create({ data: { userId: uploadedById, action: 'TICKET_ATTACHMENT_UPLOADED', entityType: 'CustomerCareAttachment', entityId: att.id, description: `Attachment uploaded to ticket`, metadata: { ticketId, publicId: cldResult.publicId } as Prisma.InputJsonValue } });
    return att;
  });
}

export async function listAttachments(ticketId: string): Promise<object[]> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');
  return prisma.customerCareAttachment.findMany({ where: { ticketId, isDeleted: false }, select: { id: true, secureUrl: true, format: true, bytes: true, originalFilename: true, createdAt: true } });
}

export async function deleteAttachment(ticketId: string, attachmentId: string, deletedById: string): Promise<void> {
  const att = await prisma.customerCareAttachment.findFirst({ where: { id: attachmentId, ticketId, isDeleted: false }, select: { id: true, publicId: true } });
  if (!att) throw new NotFoundError('Attachment not found.');
  await deleteAsset(att.publicId);
  await prisma.$transaction([
    prisma.customerCareAttachment.update({ where: { id: attachmentId }, data: { isDeleted: true } }),
    prisma.auditLog.create({ data: { userId: deletedById, action: 'TICKET_ATTACHMENT_DELETED', entityType: 'CustomerCareAttachment', entityId: attachmentId, description: 'Attachment deleted from ticket', metadata: { ticketId } as Prisma.InputJsonValue } }),
  ]);
}

// =============================================================================
// ANALYTICS AND DASHBOARD
// =============================================================================

export interface CCDashboardQuery {
  departmentId?: string; categoryId?: string; assignedToId?: string;
  zoneId?: string; dateFrom?: Date; dateTo?: Date;
}

export async function getDashboardOverview(q: CCDashboardQuery): Promise<object> {
  const base: Prisma.SupportTicketWhereInput = {
    ...(q.departmentId ? { departmentId: q.departmentId } : {}),
    ...(q.categoryId   ? { categoryId: q.categoryId }     : {}),
    ...(q.assignedToId ? { assignedToId: q.assignedToId } : {}),
    ...(q.zoneId       ? { zoneId: q.zoneId }             : {}),
    ...(q.dateFrom || q.dateTo ? { createdAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}),
  };
  const now = new Date();

  const [total, open, assigned, inProgress, waitingFarmer, waitingDept, escalated, resolved, closed, reopened] = await Promise.all([
    prisma.supportTicket.count({ where: base }),
    prisma.supportTicket.count({ where: { ...base, status: 'OPEN' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'ASSIGNED' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'IN_PROGRESS' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'WAITING_FOR_FARMER' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'WAITING_FOR_DEPARTMENT' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'ESCALATED' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'RESOLVED' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'CLOSED' } }),
    prisma.supportTicket.count({ where: { ...base, status: 'REOPENED' } }),
  ]);

  return { total, open, assigned, inProgress, waitingFarmer, waitingDept, escalated, resolved, closed, reopened, generatedAt: now.toISOString() };
}

export async function getWorkloadReport(q: CCDashboardQuery): Promise<object> {
  const rows = await prisma.supportTicket.groupBy({
    by: ['assignedToId'],
    _count: { id: true },
    where: { ...((q.departmentId ? { departmentId: q.departmentId } : {})), status: { notIn: ['RESOLVED', 'CLOSED'] }, assignedToId: { not: null } },
    orderBy: { _count: { id: 'desc' } },
    take: 20,
  });
  const withNames = await Promise.all(rows.map(async (r) => {
    const user = r.assignedToId ? await prisma.user.findUnique({ where: { id: r.assignedToId }, select: { fullName: true } }) : null;
    return { officerId: r.assignedToId, officerName: user?.fullName ?? 'Unknown', openTickets: r._count.id };
  }));
  return { workload: withNames, generatedAt: new Date().toISOString() };
}

export async function getTicketsReport(q: CCDashboardQuery & { page?: number; pageSize?: number; status?: string }): Promise<object> {
  const page = q.page ?? 1; const ps = Math.min(q.pageSize ?? 50, 500); const skip = (page - 1) * ps;
  const where: Prisma.SupportTicketWhereInput = {
    ...(q.departmentId ? { departmentId: q.departmentId } : {}),
    ...(q.categoryId   ? { categoryId: q.categoryId }     : {}),
    ...(q.assignedToId ? { assignedToId: q.assignedToId } : {}),
    ...(q.zoneId       ? { zoneId: q.zoneId }             : {}),
    ...(q.status       ? { status: q.status as never }     : {}),
    ...(q.dateFrom || q.dateTo ? { createdAt: { ...(q.dateFrom ? { gte: q.dateFrom } : {}), ...(q.dateTo ? { lte: q.dateTo } : {}) } } : {}),
  };
  const [data, total] = await prisma.$transaction([
    prisma.supportTicket.findMany({ where, skip, take: ps, orderBy: { createdAt: 'desc' }, select: { id: true, ticketReference: true, subject: true, status: true, priority: true, channelSource: true, createdAt: true, resolvedAt: true, category: { select: { name: true } }, assignedTo: { select: { id: true, fullName: true } } } }),
    prisma.supportTicket.count({ where }),
  ]);
  return { data, total, page, pageSize: ps, totalPages: Math.ceil(total / ps), generatedAt: new Date().toISOString() };
}
