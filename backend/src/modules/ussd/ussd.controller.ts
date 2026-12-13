/**
 * src/modules/ussd/ussd.controller.ts + ussd.routes.ts combined
 */
// ===== CONTROLLER =====
import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendPaginated } from '../../common/responses/apiResponse';
import { AuthorizationError } from '../../common/errors/AppError';
import { getUSSDProvider } from './ussd.provider';
import { handleUSSDRequest } from './ussd.handler';
import { listSessions } from './ussd.session.service';
import { listRegistrationRequests, getRegistrationRequest, approveRegistrationRequest, rejectRegistrationRequest } from './ussd.registration.service';
import { getUssdAnalytics } from './ussd.lookup.service';

function uid(req: Request): string {
  if (!req.user) throw new AuthorizationError('Authentication required.');
  return req.user.id;
}

export async function ussdCallbackController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Reject when USSD is not enabled
    // (prevents accidental exposure of callback surface in unconfigured environments)
    const { env } = await import('../../config/env');
    if (!env.USSD_ENABLED && !env.ENABLE_USSD) {
      res.status(503).json({ success: false, message: 'USSD service is not enabled.' });
      return;
    }

    const provider = getUSSDProvider();
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) { if (typeof v === 'string') headers[k.toLowerCase()] = v; }

    // Verify callback authenticity
    if (!provider.verifyCallback(req.body as Record<string, unknown>, headers)) {
      res.status(401).json({ success: false, message: 'Invalid callback authentication.' });
      return;
    }

    const parsed = provider.parseRequest(req.body as Record<string, unknown>, headers);
    const response = await handleUSSDRequest(parsed);
    const formatted = provider.formatResponse(response);

    res.set('Content-Type', provider.responseContentType());
    res.status(200).send(formatted);
  } catch (err) { next(err); }
}

export async function listSessionsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listSessions(req.query as never) as { sessions: object[]; total: number; page: number; pageSize: number; totalPages: number };
    sendPaginated(res, r.sessions, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}

export async function listRegistrationsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const r = await listRegistrationRequests(req.query as never) as { requests: object[]; total: number; page: number; pageSize: number; totalPages: number };
    sendPaginated(res, r.requests, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}

export async function getRegistrationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getRegistrationRequest(req.params['requestId'] as string)); } catch (err) { next(err); }
}

export async function approveRegistrationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { notes } = req.body as { notes?: string };
    sendSuccess(res, await approveRegistrationRequest(req.params['requestId'] as string, uid(req), notes), 'Registration approved.');
  } catch (err) { next(err); }
}

export async function rejectRegistrationController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { reason } = req.body as { reason: string };
    sendSuccess(res, await rejectRegistrationRequest(req.params['requestId'] as string, uid(req), reason), 'Registration rejected.');
  } catch (err) { next(err); }
}

export async function analyticsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try { sendSuccess(res, await getUssdAnalytics(req.query as never)); } catch (err) { next(err); }
}
