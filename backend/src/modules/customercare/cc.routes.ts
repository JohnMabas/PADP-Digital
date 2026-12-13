/**
 * src/modules/customercare/cc.routes.ts
 * Phase 13 — Customer Care routes. Mounted at /api/v1/customer-care
 */
import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { uploadMiddleware } from '../media/upload.middleware';
import {
  createTicketSchema, updateTicketSchema, ticketQuerySchema, ticketParamsSchema,
  attachmentParamsSchema, categoryParamsSchema, slaParamsSchema,
  assignSchema, escalateSchema, resolveSchema, statusTransitionSchema,
  addMessageSchema, createCategorySchema, updateCategorySchema,
  createSLASchema, updateSLASchema, dashboardQuerySchema, reportQuerySchema,
} from './cc.validation';
import {
  createTicketH, listTicketsH, getTicketH, assignTicketH, resolveTicketH,
  escalateTicketH, transitionStatusH, getTicketHistoryH,
  addMessageH, getMessagesH,
  addAttachmentH, listAttachmentsH, deleteAttachmentH,
  listCategoriesH, createCategoryH, updateCategoryH,
  listSLAH, createSLAH, updateSLAH,
  dashboardOverviewH, workloadH, ticketsReportH,
} from './cc.controller';

export const customerCareRouter = Router();

// === Dashboard and reports (before /:ticketId to avoid conflicts)
customerCareRouter.get('/dashboard/overview',    authenticate, requirePermission('support.analytics'), validate(dashboardQuerySchema, 'query'), dashboardOverviewH);
customerCareRouter.get('/dashboard/performance', authenticate, requirePermission('support.analytics'), validate(dashboardQuerySchema, 'query'), dashboardOverviewH);
customerCareRouter.get('/dashboard/workload',    authenticate, requirePermission('support.analytics'), validate(dashboardQuerySchema, 'query'), workloadH);
customerCareRouter.get('/reports/tickets',       authenticate, requirePermission('support.analytics'), validate(reportQuerySchema, 'query'),    ticketsReportH);

// === Categories
customerCareRouter.get('/categories',                     authenticate, requirePermission('support.view'),          listCategoriesH);
customerCareRouter.post('/categories',                    authenticate, requirePermission('support.manage_config'), validate(createCategorySchema, 'body'),  createCategoryH);
customerCareRouter.patch('/categories/:categoryId',       authenticate, requirePermission('support.manage_config'), validate(categoryParamsSchema, 'params'), validate(updateCategorySchema, 'body'), updateCategoryH);

// === SLA configuration
customerCareRouter.get('/configuration/sla',                      authenticate, requirePermission('support.manage_config'), listSLAH);
customerCareRouter.post('/configuration/sla',                     authenticate, requirePermission('support.manage_config'), validate(createSLASchema, 'body'), createSLAH);
customerCareRouter.patch('/configuration/sla/:configurationId',   authenticate, requirePermission('support.manage_config'), validate(slaParamsSchema, 'params'), validate(updateSLASchema, 'body'), updateSLAH);

// === Tickets
customerCareRouter.post('/tickets',               authenticate, requirePermission('support.create'),  validate(createTicketSchema, 'body'),  createTicketH);
customerCareRouter.get('/tickets',                authenticate, requirePermission('support.view'),    validate(ticketQuerySchema, 'query'), listTicketsH);
customerCareRouter.get('/tickets/:ticketId',      authenticate, requirePermission('support.view'),    validate(ticketParamsSchema, 'params'), getTicketH);
customerCareRouter.patch('/tickets/:ticketId',    authenticate, requirePermission('support.respond'), validate(ticketParamsSchema, 'params'), validate(updateTicketSchema, 'body'), transitionStatusH);
customerCareRouter.post('/tickets/:ticketId/assign',   authenticate, requirePermission('support.assign'),  validate(ticketParamsSchema, 'params'), validate(assignSchema, 'body'),           assignTicketH);
customerCareRouter.post('/tickets/:ticketId/reassign', authenticate, requirePermission('support.assign'),  validate(ticketParamsSchema, 'params'), validate(assignSchema, 'body'),           assignTicketH);
customerCareRouter.post('/tickets/:ticketId/escalate', authenticate, requirePermission('support.escalate'),validate(ticketParamsSchema, 'params'), validate(escalateSchema, 'body'),         escalateTicketH);
customerCareRouter.post('/tickets/:ticketId/resolve',  authenticate, requirePermission('support.resolve'), validate(ticketParamsSchema, 'params'), validate(resolveSchema, 'body'),          resolveTicketH);
customerCareRouter.post('/tickets/:ticketId/close',    authenticate, requirePermission('support.close'),   validate(ticketParamsSchema, 'params'), validate(statusTransitionSchema, 'body'), transitionStatusH);
customerCareRouter.post('/tickets/:ticketId/reopen',   authenticate, requirePermission('support.reopen'),  validate(ticketParamsSchema, 'params'), validate(statusTransitionSchema, 'body'), transitionStatusH);
customerCareRouter.get('/tickets/:ticketId/history',   authenticate, requirePermission('support.view'),    validate(ticketParamsSchema, 'params'), getTicketHistoryH);

// === Messages
customerCareRouter.get('/tickets/:ticketId/messages',  authenticate, requirePermission('support.view'),    validate(ticketParamsSchema, 'params'), getMessagesH);
customerCareRouter.post('/tickets/:ticketId/messages', authenticate, requirePermission('support.respond'), validate(ticketParamsSchema, 'params'), validate(addMessageSchema, 'body'), addMessageH);

// === Attachments
customerCareRouter.post('/tickets/:ticketId/attachments',                     authenticate, requirePermission('support.attach'), validate(ticketParamsSchema, 'params'), uploadMiddleware.single('file'), addAttachmentH);
customerCareRouter.get('/tickets/:ticketId/attachments',                      authenticate, requirePermission('support.view'),   validate(ticketParamsSchema, 'params'), listAttachmentsH);
customerCareRouter.delete('/tickets/:ticketId/attachments/:attachmentId',     authenticate, requirePermission('support.attach'), validate(attachmentParamsSchema, 'params'), deleteAttachmentH);
