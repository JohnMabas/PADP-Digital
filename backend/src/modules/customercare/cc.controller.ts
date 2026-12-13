/**
 * src/modules/customercare/cc.controller.ts
 * HTTP controllers for Phase 13 customer care.
 */
import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendCreated, sendPaginated, sendNoContent } from '../../common/responses/apiResponse';
import { AuthorizationError } from '../../common/errors/AppError';
import { createTicket, getTicket, listTickets, transitionStatus, assignTicket, resolveTicket, escalateTicket, getTicketHistory } from './cc.ticket.service';
import { addMessage, getMessages, listCategories, createCategory, updateCategory, listSLAConfigs, createSLAConfig, updateSLAConfig, addAttachment, listAttachments, deleteAttachment, getDashboardOverview, getWorkloadReport, getTicketsReport } from './cc.services';
import { loadUserPermissions } from '../rbac/rbac.service';
import { validateUploadedFile } from '../media/upload.middleware';
import type { TicketStatus } from '@prisma/client';

function uid(req: Request): string {
  if (!req.user) throw new AuthorizationError('Authentication required.');
  return req.user.id;
}

async function canViewInternal(req: Request): Promise<boolean> {
  const perms = await loadUserPermissions(uid(req));
  return perms.permissionCodes.has('support.view_internal');
}

// === TICKETS ===
export async function createTicketH(req: Request, res: Response, next: NextFunction) {
  try { sendCreated(res, await createTicket(req.body as never, uid(req)), 'Ticket created.'); } catch (e) { next(e); }
}
export async function listTicketsH(req: Request, res: Response, next: NextFunction) {
  try {
    const r = await listTickets(req.query as never) as { tickets: object[]; total: number; page: number; pageSize: number; totalPages: number };
    sendPaginated(res, r.tickets, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (e) { next(e); }
}
export async function getTicketH(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getTicket(req.params['ticketId'] as string)); } catch (e) { next(e); }
}
export async function assignTicketH(req: Request, res: Response, next: NextFunction) {
  try {
    const { toOfficerId, toDepartmentId, reason } = req.body as { toOfficerId?: string; toDepartmentId?: string; reason?: string };
    sendSuccess(res, await assignTicket(req.params['ticketId'] as string, toOfficerId ?? null, toDepartmentId ?? null, uid(req), reason), 'Ticket assigned.');
  } catch (e) { next(e); }
}
export async function resolveTicketH(req: Request, res: Response, next: NextFunction) {
  try {
    const { resolutionSummary } = req.body as { resolutionSummary: string };
    sendSuccess(res, await resolveTicket(req.params['ticketId'] as string, resolutionSummary, uid(req)), 'Ticket resolved.');
  } catch (e) { next(e); }
}
export async function escalateTicketH(req: Request, res: Response, next: NextFunction) {
  try {
    const { reason, escalatedToId, escalatedToDeptId } = req.body as { reason: string; escalatedToId?: string; escalatedToDeptId?: string };
    sendSuccess(res, await escalateTicket(req.params['ticketId'] as string, reason, uid(req), escalatedToId, escalatedToDeptId), 'Ticket escalated.');
  } catch (e) { next(e); }
}
export async function transitionStatusH(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, reason } = req.body as { status: TicketStatus; reason?: string };
    sendSuccess(res, await transitionStatus(req.params['ticketId'] as string, status, uid(req), reason));
  } catch (e) { next(e); }
}
export async function getTicketHistoryH(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getTicketHistory(req.params['ticketId'] as string)); } catch (e) { next(e); }
}

// === MESSAGES ===
export async function addMessageH(req: Request, res: Response, next: NextFunction) {
  try {
    const { content, messageType } = req.body as { content: string; messageType: string };
    const internal = await canViewInternal(req);
    sendCreated(res, await addMessage(req.params['ticketId'] as string, content, messageType, uid(req), internal), 'Message added.');
  } catch (e) { next(e); }
}
export async function getMessagesH(req: Request, res: Response, next: NextFunction) {
  try {
    const internal = await canViewInternal(req);
    sendSuccess(res, await getMessages(req.params['ticketId'] as string, internal));
  } catch (e) { next(e); }
}

// === ATTACHMENTS ===
export async function addAttachmentH(req: Request, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) { res.status(400).json({ success: false, message: 'No file uploaded.', error: { code: 'VALIDATION_ERROR' } }); return; }
    validateUploadedFile(file);
    sendCreated(res, await addAttachment(req.params['ticketId'] as string, file, uid(req)), 'Attachment uploaded.');
  } catch (e) { next(e); }
}
export async function listAttachmentsH(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await listAttachments(req.params['ticketId'] as string)); } catch (e) { next(e); }
}
export async function deleteAttachmentH(req: Request, res: Response, next: NextFunction) {
  try { await deleteAttachment(req.params['ticketId'] as string, req.params['attachmentId'] as string, uid(req)); sendNoContent(res); } catch (e) { next(e); }
}

// === CATEGORIES ===
export async function listCategoriesH(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await listCategories()); } catch (e) { next(e); }
}
export async function createCategoryH(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, description } = req.body as { name: string; description?: string };
    sendCreated(res, await createCategory(name, description ?? null), 'Category created.');
  } catch (e) { next(e); }
}
export async function updateCategoryH(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await updateCategory(req.params['categoryId'] as string, req.body as never), 'Category updated.'); } catch (e) { next(e); }
}

// === SLA ===
export async function listSLAH(_req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await listSLAConfigs()); } catch (e) { next(e); }
}
export async function createSLAH(req: Request, res: Response, next: NextFunction) {
  try { sendCreated(res, await createSLAConfig(req.body as never), 'SLA config created.'); } catch (e) { next(e); }
}
export async function updateSLAH(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await updateSLAConfig(req.params['configurationId'] as string, req.body as never), 'SLA config updated.'); } catch (e) { next(e); }
}

// === ANALYTICS ===
export async function dashboardOverviewH(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getDashboardOverview(req.query as never)); } catch (e) { next(e); }
}
export async function workloadH(req: Request, res: Response, next: NextFunction) {
  try { sendSuccess(res, await getWorkloadReport(req.query as never)); } catch (e) { next(e); }
}
export async function ticketsReportH(req: Request, res: Response, next: NextFunction) {
  try {
    const r = await getTicketsReport(req.query as never) as { data: object[]; total: number; page: number; pageSize: number; totalPages: number };
    sendPaginated(res, r.data, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (e) { next(e); }
}
