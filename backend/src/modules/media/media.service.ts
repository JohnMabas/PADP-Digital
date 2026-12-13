/**
 * src/modules/media/media.service.ts
 *
 * Media record management — Phase 10.
 * Coordinates Cloudinary uploads with database persistence.
 * Owns resource linking, ownership checks, and cleanup.
 */

import prisma from '../../config/database';
import { uploadBuffer, deleteAsset, folderFor, buildDeliveryUrl } from './cloudinary.service';
import { validateUploadedFile } from './upload.middleware';
import { NotFoundError, AuthorizationError, BusinessRuleError } from '../../common/errors/AppError';
import { logger } from '../../infrastructure/logging';
import type { MediaPurpose, Prisma } from '@prisma/client';

const svcLog = logger.child({ module: 'media.service' });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UploadMediaInput {
  file:           Express.Multer.File;
  purpose:        MediaPurpose;
  resourceType:   string;
  resourceId:     string;
  uploadedById:   string;
}

const mediaSelect = {
  id: true, publicId: true, secureUrl: true, resourceType: true, format: true,
  originalFilename: true, bytes: true, width: true, height: true,
  purpose: true, folder: true, uploadedById: true,
  resourceType2: true, resourceId: true,
  isDeleted: true, createdAt: true, updatedAt: true,
  uploadedBy: { select: { id: true, fullName: true } },
} as const;

// ---------------------------------------------------------------------------
// uploadMedia
// ---------------------------------------------------------------------------

export async function uploadMedia(input: UploadMediaInput): Promise<object> {
  validateUploadedFile(input.file);

  const folder = folderFor(input.purpose);

  // Upload to Cloudinary
  let cldResult;
  try {
    cldResult = await uploadBuffer(
      input.file.buffer,
      input.file.mimetype,
      input.file.originalname,
      { folder, purpose: input.purpose }
    );
  } catch (err) {
    throw err; // already wrapped with safe message
  }

  // Persist to database — if this fails, attempt Cloudinary cleanup
  try {
    const record = await prisma.$transaction(async (tx) => {
      const media = await tx.mediaRecord.create({
        data: {
          publicId:         cldResult.publicId,
          secureUrl:        cldResult.secureUrl,
          resourceType:     cldResult.resourceType,
          format:           cldResult.format,
          originalFilename: input.file.originalname,
          bytes:            cldResult.bytes,
          width:            cldResult.width,
          height:           cldResult.height,
          purpose:          input.purpose,
          folder:           cldResult.folder,
          uploadedById:     input.uploadedById,
          resourceType2:    input.resourceType,
          resourceId:       input.resourceId,
        },
        select: mediaSelect,
      });

      await tx.auditLog.create({
        data: {
          userId:      input.uploadedById,
          action:      'MEDIA_UPLOADED',
          entityType:  'MediaRecord',
          entityId:    media.id,
          description: `Media uploaded: ${input.purpose} for ${input.resourceType}/${input.resourceId}`,
          metadata:    { publicId: cldResult.publicId, purpose: input.purpose, bytes: cldResult.bytes } as Prisma.InputJsonValue,
        },
      });

      return media;
    });

    svcLog.info({ mediaId: record.id, publicId: cldResult.publicId }, 'Media record created');
    return record;
  } catch (dbErr) {
    // DB failed after successful Cloudinary upload — attempt cleanup
    svcLog.error({ publicId: cldResult.publicId, err: dbErr }, 'DB write failed after Cloudinary upload — attempting cleanup');
    await deleteAsset(cldResult.publicId);
    throw new Error('Media upload failed: could not save media record. The uploaded file has been cleaned up.');
  }
}

// ---------------------------------------------------------------------------
// getMedia — with ownership/permission check
// ---------------------------------------------------------------------------

export async function getMedia(mediaId: string, requestingUserId: string, hasManage: boolean): Promise<object> {
  const record = await prisma.mediaRecord.findUnique({ where: { id: mediaId }, select: mediaSelect });
  if (!record || record.isDeleted) throw new NotFoundError('Media record not found.');

  // Owner or manage permission required
  if (record.uploadedById !== requestingUserId && !hasManage) {
    throw new AuthorizationError('You do not have permission to view this media record.');
  }

  return record;
}

// ---------------------------------------------------------------------------
// listResourceMedia
// ---------------------------------------------------------------------------

export async function listResourceMedia(
  resourceType: string,
  resourceId:   string,
  page = 1,
  pageSize = 20
): Promise<{ media: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const where: Prisma.MediaRecordWhereInput = { resourceType2: resourceType, resourceId, isDeleted: false };
  const skip = (page - 1) * pageSize;

  const [media, total] = await prisma.$transaction([
    prisma.mediaRecord.findMany({ where, select: mediaSelect, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.mediaRecord.count({ where }),
  ]);

  return { media, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

// ---------------------------------------------------------------------------
// replaceMedia
// ---------------------------------------------------------------------------

export async function replaceMedia(
  mediaId:       string,
  file:          Express.Multer.File,
  uploadedById:  string,
  hasManage:     boolean
): Promise<object> {
  const existing = await prisma.mediaRecord.findUnique({
    where: { id: mediaId },
    select: { id: true, publicId: true, uploadedById: true, purpose: true, resourceType2: true, resourceId: true, isDeleted: true },
  });
  if (!existing || existing.isDeleted) throw new NotFoundError('Media record not found.');
  if (existing.uploadedById !== uploadedById && !hasManage) {
    throw new AuthorizationError('You do not have permission to replace this media.');
  }

  validateUploadedFile(file);

  const folder = folderFor(existing.purpose);
  const oldPublicId = existing.publicId;

  // Upload replacement
  let newCld;
  try {
    newCld = await uploadBuffer(file.buffer, file.mimetype, file.originalname, { folder, purpose: existing.purpose });
  } catch (err) {
    throw err;
  }

  // Update DB — if this fails, clean up new upload and preserve original
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const media = await tx.mediaRecord.update({
        where: { id: mediaId },
        data: {
          publicId:         newCld.publicId,
          secureUrl:        newCld.secureUrl,
          format:           newCld.format,
          bytes:            newCld.bytes,
          width:            newCld.width,
          height:           newCld.height,
          originalFilename: file.originalname,
        },
        select: mediaSelect,
      });

      await tx.auditLog.create({
        data: {
          userId:      uploadedById,
          action:      'MEDIA_REPLACED',
          entityType:  'MediaRecord',
          entityId:    mediaId,
          description: `Media replaced for ${existing.resourceType2}/${existing.resourceId}`,
          metadata:    { oldPublicId, newPublicId: newCld.publicId } as Prisma.InputJsonValue,
        },
      });

      return media;
    });

    // DB succeeded — now safely delete old Cloudinary asset
    const deleted = await deleteAsset(oldPublicId);
    if (!deleted) {
      svcLog.warn({ oldPublicId }, 'Old Cloudinary asset could not be deleted after replace — orphaned asset');
    }

    return updated;
  } catch (dbErr) {
    // DB failed — clean up the newly uploaded replacement, preserve original
    svcLog.error({ newPublicId: newCld.publicId, err: dbErr }, 'DB update failed during replace — cleaning up new upload');
    await deleteAsset(newCld.publicId);
    throw new Error('Media replacement failed: database update failed. Original media preserved.');
  }
}

// ---------------------------------------------------------------------------
// deleteMedia
// ---------------------------------------------------------------------------

export async function deleteMedia(
  mediaId:       string,
  requestingUserId: string,
  hasDeleteAny:  boolean
): Promise<void> {
  const existing = await prisma.mediaRecord.findUnique({
    where: { id: mediaId },
    select: { id: true, publicId: true, uploadedById: true, purpose: true, isDeleted: true, resourceType2: true, resourceId: true },
  });
  if (!existing || existing.isDeleted) throw new NotFoundError('Media record not found.');
  if (existing.uploadedById !== requestingUserId && !hasDeleteAny) {
    throw new AuthorizationError('You do not have permission to delete this media.');
  }

  // Attempt Cloudinary deletion first
  const cldDeleted = await deleteAsset(existing.publicId);
  if (!cldDeleted) {
    svcLog.error({ publicId: existing.publicId }, 'Cloudinary deletion failed — not marking record as deleted');
    throw new BusinessRuleError('Could not delete media from storage. The media record has been preserved. Please try again.');
  }

  // Soft-delete the DB record
  await prisma.$transaction(async (tx) => {
    await tx.mediaRecord.update({
      where: { id: mediaId },
      data:  { isDeleted: true, deletedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        userId:      requestingUserId,
        action:      'MEDIA_DELETED',
        entityType:  'MediaRecord',
        entityId:    mediaId,
        description: `Media deleted: ${existing.purpose} for ${existing.resourceType2}/${existing.resourceId}`,
        metadata:    { publicId: existing.publicId } as Prisma.InputJsonValue,
      },
    });
  });

  svcLog.info({ mediaId, publicId: existing.publicId }, 'Media deleted');
}

// ---------------------------------------------------------------------------
// listOrphanedMedia — identifies records that may need cleanup
// ---------------------------------------------------------------------------

export async function listOrphanedMedia(page = 1, pageSize = 20): Promise<object> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // older than 24h
  const where: Prisma.MediaRecordWhereInput = {
    isDeleted: false,
    OR: [
      { resourceId: null },
      { resourceType2: null },
    ],
    createdAt: { lt: cutoff },
  };
  const skip = (page - 1) * pageSize;

  const [media, total] = await prisma.$transaction([
    prisma.mediaRecord.findMany({ where, select: mediaSelect, orderBy: { createdAt: 'asc' }, skip, take: pageSize }),
    prisma.mediaRecord.count({ where }),
  ]);

  return { media, total, page, pageSize, totalPages: Math.ceil(total / pageSize), note: 'Review before deleting. Never auto-delete without verification.' };
}

// ---------------------------------------------------------------------------
// updateResourceLink — links a media record to a resource after creation
// ---------------------------------------------------------------------------

export async function updateResourceLink(
  mediaId:      string,
  resourceType: string,
  resourceId:   string,
  actorId:      string
): Promise<object> {
  const record = await prisma.mediaRecord.findUnique({ where: { id: mediaId }, select: { id: true, uploadedById: true, isDeleted: true } });
  if (!record || record.isDeleted) throw new NotFoundError('Media record not found.');
  if (record.uploadedById !== actorId) throw new AuthorizationError('You cannot modify this media record.');

  return prisma.mediaRecord.update({
    where: { id: mediaId },
    data:  { resourceType2: resourceType, resourceId },
    select: mediaSelect,
  });
}

// ---------------------------------------------------------------------------
// getDeliveryUrl — returns a Cloudinary transformation URL
// ---------------------------------------------------------------------------

export function getDeliveryUrl(publicId: string, opts?: { width?: number; height?: number }): string {
  return buildDeliveryUrl(publicId, opts);
}
