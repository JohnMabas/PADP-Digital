/**
 * src/modules/ussd/ussd.routes.ts
 * Phase 12 — USSD routes. Mounted at /api/v1/ussd
 */
import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { ussdCallbackSchema, registrationListSchema, registrationParamsSchema, rejectRegistrationSchema, approveRegistrationSchema, sessionListSchema, analyticsQuerySchema } from './ussd.validation';
import { ussdCallbackController, listSessionsController, listRegistrationsController, getRegistrationController, approveRegistrationController, rejectRegistrationController, analyticsController } from './ussd.controller';

export const ussdRouter = Router();

// Public callback — provider calls this (no authenticate; auth done inside controller)
ussdRouter.post('/callback', validate(ussdCallbackSchema, 'body'), ussdCallbackController);

// Admin endpoints
ussdRouter.get('/sessions',                                    authenticate, requirePermission('ussd.view_sessions'),       validate(sessionListSchema, 'query'),        listSessionsController);
ussdRouter.get('/registration-requests',                       authenticate, requirePermission('ussd.view_registrations'),  validate(registrationListSchema, 'query'),   listRegistrationsController);
ussdRouter.get('/registration-requests/:requestId',            authenticate, requirePermission('ussd.view_registrations'),  validate(registrationParamsSchema, 'params'), getRegistrationController);
ussdRouter.post('/registration-requests/:requestId/approve',   authenticate, requirePermission('ussd.review_registration'), validate(registrationParamsSchema, 'params'), validate(approveRegistrationSchema, 'body'), approveRegistrationController);
ussdRouter.post('/registration-requests/:requestId/reject',    authenticate, requirePermission('ussd.review_registration'), validate(registrationParamsSchema, 'params'), validate(rejectRegistrationSchema, 'body'),  rejectRegistrationController);
ussdRouter.get('/analytics',                                   authenticate, requirePermission('ussd.admin'),               validate(analyticsQuerySchema, 'query'),      analyticsController);
