/**
 * src/modules/media/media.routes.ts
 * Phase 10 — Media routes. Mounted at /api/v1/media
 */
import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { uploadMiddleware } from './upload.middleware';
import {
  mediaParamsSchema, uploadMediaSchema, resourceMediaParamsSchema,
  resourceMediaQuerySchema,
} from './media.validation';
import {
  uploadHandler, getMediaHandler, listResourceMediaHandler,
  replaceMediaHandler, deleteMediaHandler, orphanedMediaHandler,
} from './media.controller';

export const mediaRouter = Router();

// Admin-only: orphaned media list (before /:mediaId to avoid conflict)
mediaRouter.get(
  '/admin/orphaned',
  authenticate,
  requirePermission('media.manage'),
  orphanedMediaHandler
);

// Resource media list
mediaRouter.get(
  '/resource/:resourceType/:resourceId',
  authenticate,
  requirePermission('media.view'),
  validate(resourceMediaParamsSchema, 'params'),
  validate(resourceMediaQuerySchema, 'query'),
  listResourceMediaHandler
);

// Upload
mediaRouter.post(
  '/upload',
  authenticate,
  requirePermission('media.upload'),
  uploadMiddleware.single('file'),
  validate(uploadMediaSchema, 'body'),
  uploadHandler
);

// Get single record
mediaRouter.get(
  '/:mediaId',
  authenticate,
  requirePermission('media.view'),
  validate(mediaParamsSchema, 'params'),
  getMediaHandler
);

// Replace
mediaRouter.post(
  '/:mediaId/replace',
  authenticate,
  requirePermission('media.upload'),
  uploadMiddleware.single('file'),
  validate(mediaParamsSchema, 'params'),
  replaceMediaHandler
);

// Delete
mediaRouter.delete(
  '/:mediaId',
  authenticate,
  requirePermission('media.delete'),
  validate(mediaParamsSchema, 'params'),
  deleteMediaHandler
);
