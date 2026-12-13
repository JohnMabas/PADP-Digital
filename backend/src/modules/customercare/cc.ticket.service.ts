/**
 * src/modules/customercare/cc.ticket.service.ts
 *
 * Customer care ticket management — Phase 13.
 * CRUD, status transitions, assignment, escalation, resolution.
 */
import prisma from '../../config/database';
import { generateTicketRef } from './cc.ref';
import { NotFoundError, BusinessRuleError } from '../../common/errors/AppError';
import { logger } from '../../infrastructure/logging';
import type { Prisma, TicketStatus } from '@prisma/client';

const svcLog = logger.child({ module: 'cc.ticket.service' });

// Valid status transitions
const VALID_TRANSITIONS: Record<string, TicketStatus[]> = {
  OPEN:                    ['ASSIGNED', 'ESCALATED', 'CLOSED'],
  ASSIGNED:                ['IN_PROGRESS', 'WAITING_FOR_FARMER', 'WAITING_FOR_DEPARTMENT', 'ESCALATED', 'RESOLVED'],
  IN_PROGRESS:             ['WAITING_FOR_FARMER', 'WAITING_FOR_DEPARTMENT', 'ESCALATED', 'RESOLVED'],
  WAITING_FOR_FARMER:      ['IN_PROGRESS', 'RESOLVED', 'CLOSED', 'ESCALATED'],
  WAITING_FOR_DEPARTMENT:  ['IN_PROGRESS', 'ESCALATED', 'RESOLVED'],
  ESCALATED:               ['IN_PROGRESS', 'ASSIGNED', 'RESOLVED'],
  RESOLVED:                ['CLOSED', 'REOPENED'],
  CLOSED:                  ['REOPENED'],
  REOPENED:                ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'],
};

const ticketSelect = {
  id: true, ticketReference: true, subject: true, description: true, status: true, priority: true,
  channelSource: true, farmerId: true, submittedById: true, assignedToId: true, assignedAt: true,
  departmentId: true, categoryId: true, zoneId: true,
  unregisteredName: true, unregisteredPhone: true, unregisteredLocation: true,
  resolutionSummary: true, resolvedById: true, resolvedAt: true,
  reopenedAt: true, reopenCount: true, relatedEnquiryId: true,
  createdAt: true, updatedAt: true,
  farmer: { select: { id: true, farmerCode: true, firstName: true, lastName: true } },
  submittedBy: { select: { id: true, fullName: true } },
  assignedTo:  { select: { id: true, fullName: true } },
  resolvedBy:  { select: { id: true, fullName: true } },
  category:    { select: { id: true, name: true } },
  department:  { select: { id: true, name: true } },
  _count: { select: { messages: true, attachments: true, escalations: true } },
} as const;

// ---------------------------------------------------------------------------
// createTicket
// ---------------------------------------------------------------------------
export async function createTicket(input: {
  subject: string; description: string; priority?: string; channelSource?: string;
  categoryId?: string | null; farmerId?: string | null; departmentId?: string | null;
  zoneId?: string | null; unregisteredName?: string | null; unregisteredPhone?: string | null;
  unregisteredLocation?: string | null; relatedEnquiryId?: string | null;
}, createdById: string): Promise<object> {
  if (!input.farmerId && !input.unregisteredName) {
    throw new BusinessRuleError('Either farmerId or unregisteredName must be provided.');
  }
  if (input.farmerId) {
    const farmer = await prisma.farmer.findFirst({ where: { id: input.farmerId, deletedAt: null }, select: { id: true } });
    if (!farmer) throw new NotFoundError('Farmer not found.');
  }

  const ticket = await prisma.$transaction(async (tx) => {
    const ref = await generateTicketRef(tx);
    const t = await tx.supportTicket.create({
      data: {
        ticketReference: ref,
        subject: input.subject,
        description: input.description,
        status: 'OPEN',
        priority: (input.priority ?? 'MEDIUM') as never,
        channelSource: (input.channelSource ?? 'STAFF_ASSISTED') as never,
        farmerId: input.farmerId ?? null,
        submittedById: createdById,
        categoryId: input.categoryId ?? null,
        departmentId: input.departmentId ?? null,
        zoneId: input.zoneId ?? null,
        unregisteredName: input.unregisteredName ?? null,
        unregisteredPhone: input.unregisteredPhone ?? null,
        unregisteredLocation: input.unregisteredLocation ?? null,
        relatedEnquiryId: input.relatedEnquiryId ?? null,
      },
      select: ticketSelect,
    });
    await tx.customerCareStatusHistory.create({
      data: { ticketId: t.id, actorId: createdById, fromStatus: '', toStatus: 'OPEN', reason: 'Ticket created' },
    });
    await tx.auditLog.create({
      data: { userId: createdById, action: 'TICKET_CREATED', entityType: 'SupportTicket', entityId: t.id, description: `Ticket ${ref} created`, metadata: { ref, channel: input.channelSource } as Prisma.InputJsonValue },
    });
    svcLog.info({ ticketId: t.id, ref }, 'Customer care ticket created');
    return t;
  });
  return ticket;
}

// ---------------------------------------------------------------------------
// getTicket
// ---------------------------------------------------------------------------
export async function getTicket(ticketId: string): Promise<object> {
  const t = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: ticketSelect });
  if (!t) throw new NotFoundError('Ticket not found.');
  return t;
}

// ---------------------------------------------------------------------------
// listTickets
// ---------------------------------------------------------------------------
export async function listTickets(query: {
  page?: number; pageSize?: number; status?: string; priority?: string; categoryId?: string;
  departmentId?: string; assignedToId?: string; farmerId?: string; zoneId?: string;
  search?: string; dateFrom?: Date; dateTo?: Date;
}): Promise<{ tickets: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1; const ps = Math.min(query.pageSize ?? 20, 100); const skip = (page - 1) * ps;
  const where: Prisma.SupportTicketWhereInput = {
    ...(query.status     ? { status: query.status as never }         : {}),
    ...(query.priority   ? { priority: query.priority as never }     : {}),
    ...(query.categoryId ? { categoryId: query.categoryId }          : {}),
    ...(query.departmentId ? { departmentId: query.departmentId }    : {}),
    ...(query.assignedToId ? { assignedToId: query.assignedToId }    : {}),
    ...(query.farmerId   ? { farmerId: query.farmerId }              : {}),
    ...(query.zoneId     ? { zoneId: query.zoneId }                  : {}),
    ...(query.dateFrom || query.dateTo ? { createdAt: { ...(query.dateFrom ? { gte: query.dateFrom } : {}), ...(query.dateTo ? { lte: query.dateTo } : {}) } } : {}),
    ...(query.search ? { OR: [{ subject: { contains: query.search, mode: 'insensitive' } }, { ticketReference: { contains: query.search, mode: 'insensitive' } }] } : {}),
  };
  const [tickets, total] = await prisma.$transaction([
    prisma.supportTicket.findMany({ where, select: ticketSelect, orderBy: { createdAt: 'desc' }, skip, take: ps }),
    prisma.supportTicket.count({ where }),
  ]);
  return { tickets, total, page, pageSize: ps, totalPages: Math.ceil(total / ps) };
}

// ---------------------------------------------------------------------------
// transitionStatus
// ---------------------------------------------------------------------------
export async function transitionStatus(ticketId: string, newStatus: TicketStatus, actorId: string, reason?: string | null): Promise<object> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, status: true, ticketReference: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');

  const allowed = VALID_TRANSITIONS[ticket.status] ?? [];
  if (!allowed.includes(newStatus)) {
    throw new BusinessRuleError(`Cannot transition from ${ticket.status} to ${newStatus}. Allowed: ${allowed.join(', ') || 'none'}.`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const extraData: Record<string, unknown> = {};
    if (newStatus === 'REOPENED') { extraData.reopenedAt = new Date(); extraData.reopenedById = actorId; extraData.reopenCount = { increment: 1 }; }

    const t = await tx.supportTicket.update({
      where: { id: ticketId },
      data: { status: newStatus, ...extraData } as Prisma.SupportTicketUpdateInput,
      select: ticketSelect,
    });
    await tx.customerCareStatusHistory.create({
      data: { ticketId, actorId, fromStatus: ticket.status, toStatus: newStatus, reason: reason ?? null },
    });
    await tx.auditLog.create({
      data: { userId: actorId, action: `TICKET_${newStatus}`, entityType: 'SupportTicket', entityId: ticketId, description: `Ticket ${ticket.ticketReference} status: ${ticket.status} → ${newStatus}`, metadata: { from: ticket.status, to: newStatus, reason } as Prisma.InputJsonValue },
    });
    return t;
  });
  return updated;
}

// ---------------------------------------------------------------------------
// assignTicket
// ---------------------------------------------------------------------------
export async function assignTicket(ticketId: string, toOfficerId: string | null, toDepartmentId: string | null, assignedById: string, reason?: string | null): Promise<object> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, assignedToId: true, departmentId: true, ticketReference: true, status: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');

  if (toOfficerId) {
    const officer = await prisma.user.findUnique({ where: { id: toOfficerId, status: 'ACTIVE' }, select: { id: true } });
    if (!officer) throw new BusinessRuleError('Target officer not found or inactive.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const t = await tx.supportTicket.update({
      where: { id: ticketId },
      data: {
        assignedToId: toOfficerId ?? undefined,
        assignedAt: toOfficerId ? new Date() : undefined,
        departmentId: toDepartmentId ?? undefined,
        status: ticket.status === 'OPEN' ? 'ASSIGNED' : ticket.status,
      } as Prisma.SupportTicketUpdateInput,
      select: ticketSelect,
    });
    await tx.customerCareAssignmentHistory.create({
      data: { ticketId, assignedById, fromOfficerId: ticket.assignedToId ?? null, toOfficerId: toOfficerId ?? null, fromDepartmentId: ticket.departmentId ?? null, toDepartmentId: toDepartmentId ?? null, reason: reason ?? null },
    });
    await tx.auditLog.create({
      data: { userId: assignedById, action: 'TICKET_ASSIGNED', entityType: 'SupportTicket', entityId: ticketId, description: `Ticket ${ticket.ticketReference} assigned`, metadata: { toOfficerId, toDepartmentId } as Prisma.InputJsonValue },
    });
    return t;
  });
  return updated;
}

// ---------------------------------------------------------------------------
// resolveTicket
// ---------------------------------------------------------------------------
export async function resolveTicket(ticketId: string, resolutionSummary: string, resolvedById: string): Promise<object> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, status: true, ticketReference: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');
  const allowed = VALID_TRANSITIONS[ticket.status] ?? [];
  if (!allowed.includes('RESOLVED')) throw new BusinessRuleError(`Cannot resolve a ticket with status "${ticket.status}".`);

  return prisma.$transaction(async (tx) => {
    const t = await tx.supportTicket.update({
      where: { id: ticketId },
      data: { status: 'RESOLVED', resolvedById, resolvedAt: new Date(), resolutionSummary },
      select: ticketSelect,
    });
    await tx.customerCareStatusHistory.create({ data: { ticketId, actorId: resolvedById, fromStatus: ticket.status, toStatus: 'RESOLVED', reason: resolutionSummary } });
    await tx.auditLog.create({ data: { userId: resolvedById, action: 'TICKET_RESOLVED', entityType: 'SupportTicket', entityId: ticketId, description: `Ticket ${ticket.ticketReference} resolved`, metadata: { summary: resolutionSummary.slice(0, 200) } as Prisma.InputJsonValue } });
    return t;
  });
}

// ---------------------------------------------------------------------------
// escalateTicket
// ---------------------------------------------------------------------------
export async function escalateTicket(ticketId: string, reason: string, escalatedById: string, escalatedToId?: string | null, escalatedToDeptId?: string | null): Promise<object> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, status: true, ticketReference: true } });
  if (!ticket) throw new NotFoundError('Ticket not found.');

  return prisma.$transaction(async (tx) => {
    await tx.supportTicket.update({ where: { id: ticketId }, data: { status: 'ESCALATED' } });
    await tx.customerCareEscalation.create({ data: { ticketId, escalatedById, escalatedToId: escalatedToId ?? null, escalatedToDeptId: escalatedToDeptId ?? null, reason, status: 'OPEN' } });
    await tx.customerCareStatusHistory.create({ data: { ticketId, actorId: escalatedById, fromStatus: ticket.status, toStatus: 'ESCALATED', reason } });
    await tx.auditLog.create({ data: { userId: escalatedById, action: 'TICKET_ESCALATED', entityType: 'SupportTicket', entityId: ticketId, description: `Ticket ${ticket.ticketReference} escalated`, metadata: { reason: reason.slice(0, 200) } as Prisma.InputJsonValue } });
    return getTicket(ticketId);
  });
}

// ---------------------------------------------------------------------------
// getTicketHistory
// ---------------------------------------------------------------------------
export async function getTicketHistory(ticketId: string): Promise<object[]> {
  const t = await prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
  if (!t) throw new NotFoundError('Ticket not found.');
  return prisma.customerCareStatusHistory.findMany({ where: { ticketId }, orderBy: { createdAt: 'asc' } });
}
