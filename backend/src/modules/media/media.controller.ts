/**
 * src/modules/media/media.controller.ts
 * HTTP controllers for Phase 10 media endpoints.
 */
import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendCreated, sendPaginated, sendNoContent } from '../../common/responses/apiResponse';
import { AuthorizationError, ValidationError } from '../../common/errors/AppError';
import { loadUserPermissions } from '../rbac/rbac.service';
import { uploadMedia, getMedia, listResourceMedia, replaceMedia, deleteMedia, listOrphanedMedia } from './media.service';
import { validateUploadedFile } from './upload.middleware';
import type { MediaPurpose } from '@prisma/client';

function uid(req: Request): string {
  if (!req.user) throw new AuthorizationError('Authentication required.');
  return req.user.id;
}

async function perms(req: Request) {
  return loadUserPermissions(uid(req));
}

// POST /api/v1/media/upload
export async function uploadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = uid(req);
    const file = req.file;
    if (!file) throw new ValidationError('No file uploaded. Use multipart/form-data with field name "file".');

    validateUploadedFile(file);

    const body = req.body as { purpose: string; resourceType: string; resourceId: string };
    const result = await uploadMedia({
      file,
      purpose:      body.purpose as MediaPurpose,
      resourceType: body.resourceType,
      resourceId:   body.resourceId,
      uploadedById: userId,
    });

    sendCreated(res, result, 'Media uploaded successfully.');
  } catch (err) { next(err); }
}

// GET /api/v1/media/:mediaId
export async function getMediaHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId  = uid(req);
    const p       = await perms(req);
    const hasManage = p.permissionCodes.has('media.manage') || p.permissionCodes.has('media.view_sensitive');
    sendSuccess(res, await getMedia(req.params['mediaId'] as string, userId, hasManage));
  } catch (err) { next(err); }
}

// GET /api/v1/media/resource/:resourceType/:resourceId
export async function listResourceMediaHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page     = Number((req.query as Record<string, string>).page ?? 1);
    const pageSize = Number((req.query as Record<string, string>).pageSize ?? 20);
    const r = await listResourceMedia(
      req.params['resourceType'] as string,
      req.params['resourceId'] as string,
      page, pageSize
    );
    sendPaginated(res, r.media, { total: r.total, page: r.page, pageSize: r.pageSize, totalPages: r.totalPages });
  } catch (err) { next(err); }
}

// POST /api/v1/media/:mediaId/replace
export async function replaceMediaHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId     = uid(req);
    const p          = await perms(req);
    const hasManage  = p.permissionCodes.has('media.manage');
    const file       = req.file;
    if (!file) throw new ValidationError('No replacement file uploaded.');

    sendSuccess(res, await replaceMedia(req.params['mediaId'] as string, file, userId, hasManage), 'Media replaced successfully.');
  } catch (err) { next(err); }
}

// DELETE /api/v1/media/:mediaId
export async function deleteMediaHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId        = uid(req);
    const p             = await perms(req);
    const hasDeleteAny  = p.permissionCodes.has('media.delete_any') || p.permissionCodes.has('media.manage');
    await deleteMedia(req.params['mediaId'] as string, userId, hasDeleteAny);
    sendNoContent(res);
  } catch (err) { next(err); }
}

// GET /api/v1/media/admin/orphaned
export async function orphanedMediaHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page     = Number((req.query as Record<string, string>).page ?? 1);
    const pageSize = Number((req.query as Record<string, string>).pageSize ?? 20);
    sendSuccess(res, await listOrphanedMedia(page, pageSize));
  } catch (err) { next(err); }
}
