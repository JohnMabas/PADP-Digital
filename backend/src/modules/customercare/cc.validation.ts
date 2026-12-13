/**
 * src/modules/customercare/cc.validation.ts
 * Joi schemas for Phase 13.
 */
import Joi from 'joi';

const uuid = Joi.string().uuid({ version: 'uuidv4' });
const pagination = { page: Joi.number().integer().min(1).default(1), pageSize: Joi.number().integer().min(1).max(500).default(20) };
const STATUSES = ['OPEN','ASSIGNED','IN_PROGRESS','WAITING_FOR_FARMER','WAITING_FOR_DEPARTMENT','ESCALATED','RESOLVED','CLOSED','REOPENED'] as const;
const PRIORITIES = ['LOW','MEDIUM','HIGH','URGENT'] as const;
const CHANNELS = ['IN_APP','USSD','PHONE','IN_PERSON','WEB','EMAIL','ADMIN_CREATED','STAFF_ASSISTED'] as const;
const MSG_TYPES = ['FARMER_RESPONSE','STAFF_INTERNAL_NOTE','DEPARTMENT_RESPONSE','SYSTEM_MESSAGE'] as const;

export const createTicketSchema = Joi.object({
  subject:              Joi.string().trim().min(5).max(300).required(),
  description:          Joi.string().trim().min(10).max(5000).required(),
  priority:             Joi.string().valid(...PRIORITIES).default('MEDIUM'),
  channelSource:        Joi.string().valid(...CHANNELS).default('STAFF_ASSISTED'),
  categoryId:           uuid.optional().allow(null),
  farmerId:             uuid.optional().allow(null),
  departmentId:         uuid.optional().allow(null),
  zoneId:               uuid.optional().allow(null),
  unregisteredName:     Joi.string().trim().max(200).optional().allow(null),
  unregisteredPhone:    Joi.string().trim().max(30).optional().allow(null),
  unregisteredLocation: Joi.string().trim().max(500).optional().allow(null),
  relatedEnquiryId:     uuid.optional().allow(null),
});

export const updateTicketSchema = Joi.object({
  subject:     Joi.string().trim().min(5).max(300).optional(),
  description: Joi.string().trim().min(10).max(5000).optional(),
  priority:    Joi.string().valid(...PRIORITIES).optional(),
  categoryId:  uuid.optional().allow(null),
  departmentId:uuid.optional().allow(null),
  zoneId:      uuid.optional().allow(null),
}).min(1);

export const ticketParamsSchema    = Joi.object({ ticketId: uuid.required() });
export const attachmentParamsSchema = Joi.object({ ticketId: uuid.required(), attachmentId: uuid.required() });
export const categoryParamsSchema  = Joi.object({ categoryId: uuid.required() });
export const slaParamsSchema       = Joi.object({ configurationId: uuid.required() });

export const ticketQuerySchema = Joi.object({
  ...pagination,
  status: Joi.string().valid(...STATUSES).optional(),
  priority: Joi.string().valid(...PRIORITIES).optional(),
  categoryId: uuid.optional(), departmentId: uuid.optional(),
  assignedToId: uuid.optional(), farmerId: uuid.optional(), zoneId: uuid.optional(),
  search: Joi.string().trim().max(200).optional().allow(''),
  dateFrom: Joi.date().iso().optional(), dateTo: Joi.date().iso().optional(),
});

export const assignSchema = Joi.object({
  toOfficerId:   uuid.optional().allow(null),
  toDepartmentId:uuid.optional().allow(null),
  reason:        Joi.string().trim().max(500).optional().allow(null),
}).or('toOfficerId', 'toDepartmentId');

export const escalateSchema = Joi.object({
  reason:           Joi.string().trim().min(5).max(1000).required(),
  escalatedToId:    uuid.optional().allow(null),
  escalatedToDeptId:uuid.optional().allow(null),
});

export const resolveSchema = Joi.object({
  resolutionSummary: Joi.string().trim().min(10).max(2000).required(),
});

export const statusTransitionSchema = Joi.object({
  status: Joi.string().valid(...STATUSES).required(),
  reason: Joi.string().trim().max(500).optional().allow(null),
});

export const addMessageSchema = Joi.object({
  content:     Joi.string().trim().min(1).max(5000).required(),
  messageType: Joi.string().valid(...MSG_TYPES).default('STAFF_INTERNAL_NOTE'),
});

export const createCategorySchema = Joi.object({
  name:        Joi.string().trim().min(2).max(200).required(),
  description: Joi.string().trim().max(500).optional().allow(null),
});

export const updateCategorySchema = Joi.object({
  name:        Joi.string().trim().min(2).max(200).optional(),
  description: Joi.string().trim().max(500).optional().allow(null),
  isActive:    Joi.boolean().optional(),
}).min(1);

export const createSLASchema = Joi.object({
  priority:               Joi.string().valid(...PRIORITIES).optional().allow(null),
  categoryId:             uuid.optional().allow(null),
  responseTargetMinutes:  Joi.number().integer().min(1).required(),
  resolutionTargetMinutes:Joi.number().integer().min(1).required(),
});

export const updateSLASchema = Joi.object({
  responseTargetMinutes:  Joi.number().integer().min(1).optional(),
  resolutionTargetMinutes:Joi.number().integer().min(1).optional(),
  isActive:               Joi.boolean().optional(),
}).min(1);

export const dashboardQuerySchema = Joi.object({
  departmentId: uuid.optional(), categoryId: uuid.optional(),
  assignedToId: uuid.optional(), zoneId: uuid.optional(),
  dateFrom: Joi.date().iso().optional(), dateTo: Joi.date().iso().optional(),
});

export const reportQuerySchema = Joi.object({
  ...pagination, ...dashboardQuerySchema.describe().keys,
  status: Joi.string().valid(...STATUSES).optional(),
});
