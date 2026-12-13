/**
 * src/modules/media/upload.middleware.ts
 * Multer upload middleware and file validation — Phase 10.
 */
import multer, { type FileFilterCallback } from 'multer';
import type { Request } from 'express';
import { env } from '../../config/env';
import { ValidationError } from '../../common/errors/AppError';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTS  = new Set(['.jpg', '.jpeg', '.png', '.webp']);

// Magic byte signatures
const SIGNATURES = [
  { bytes: [0xFF, 0xD8, 0xFF], offset: 0 },             // JPEG
  { bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A], offset: 0 }, // PNG
  { bytes: [0x52, 0x49, 0x46, 0x46], offset: 0, extra: { offset: 8, value: 'WEBP' } }, // WebP
];

export function validateMagicBytes(buffer: Buffer): boolean {
  for (const sig of SIGNATURES) {
    const slice = [...buffer.slice(sig.offset, sig.offset + sig.bytes.length)];
    if (sig.bytes.every((b, i) => b === slice[i])) {
      if ('extra' in sig && sig.extra) {
        return buffer.slice(sig.extra.offset, sig.extra.offset + 4).toString('ascii') === sig.extra.value;
      }
      return true;
    }
  }
  return false;
}

function fileFilter(_req: Request, file: Express.Multer.File, cb: FileFilterCallback): void {
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    return cb(new ValidationError(`Unsupported file type "${file.mimetype}". Allowed: JPEG, PNG, WebP.`));
  }
  const ext = `.${(file.originalname.split('.').pop() ?? '').toLowerCase()}`;
  if (!ALLOWED_EXTS.has(ext)) {
    return cb(new ValidationError(`Unsupported extension "${ext}". Allowed: .jpg, .jpeg, .png, .webp`));
  }
  cb(null, true);
}

const maxBytes = () => (env.CLOUDINARY_MAX_FILE_SIZE_MB || 5) * 1024 * 1024;

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: maxBytes(), files: 1, fields: 10 },
  fileFilter,
});

export function validateUploadedFile(file: Express.Multer.File | undefined): void {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new ValidationError('No file uploaded or file is empty.');
  }
  if (!validateMagicBytes(file.buffer)) {
    throw new ValidationError('File content does not match a supported image format.');
  }
  if (file.size > maxBytes()) {
    throw new ValidationError(
      `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum: ${env.CLOUDINARY_MAX_FILE_SIZE_MB} MB.`
    );
  }
}
