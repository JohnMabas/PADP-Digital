/**
 * src/modules/media/cloudinary.service.ts
 *
 * Cloudinary integration service — Phase 10.
 *
 * Rules:
 *  - Uses the official cloudinary SDK (v2 API).
 *  - Dev-safe: when credentials are absent, logs intended operations and
 *    returns a mock result so the API server starts without Cloudinary.
 *  - In production, failures are thrown and logged (never silently swallowed).
 *  - Never exposes CLOUDINARY_API_SECRET in responses or logs.
 *  - All uploads are signed (server-side upload). No unsigned uploads.
 *  - Public IDs are deterministic: folder/purpose/uuid to prevent collisions.
 */

import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import { randomBytes } from 'crypto';

const cldLog = logger.child({ module: 'cloudinary.service' });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CloudinaryUploadResult {
  publicId:     string;
  secureUrl:    string;
  resourceType: string;
  format:       string;
  bytes:        number;
  width:        number | null;
  height:       number | null;
  folder:       string;
}

export interface CloudinaryUploadOptions {
  folder:    string;
  publicId?: string;
  purpose:   string;
  /** Transformations applied at upload (eager) */
  eager?: { width?: number; height?: number; crop?: string; quality?: string | number }[];
}

// Max dimensions for profile photos
const PROFILE_MAX_WIDTH  = 800;
const PROFILE_MAX_HEIGHT = 800;

// ---------------------------------------------------------------------------
// Credential check
// ---------------------------------------------------------------------------

function isConfigured(): boolean {
  return !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

// Lazily configure once
let configured = false;
function ensureConfigured(): void {
  if (configured) return;
  if (!isConfigured()) return;
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key:    env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure:     true,
  });
  configured = true;
}

// ---------------------------------------------------------------------------
// Dev-mode stub
// ---------------------------------------------------------------------------

function devUploadResult(options: CloudinaryUploadOptions, originalFilename?: string): CloudinaryUploadResult {
  const fakeId = `${options.folder}/${options.purpose}/${randomBytes(8).toString('hex')}`;
  cldLog.info(
    { folder: options.folder, purpose: options.purpose, originalFilename },
    '[DEV] Cloudinary upload skipped — no credentials. Returning mock result.'
  );
  console.log('\n════════════════════════════════════════════════');
  console.log('[DEV CLOUDINARY — not uploaded]');
  console.log(`  Folder  : ${options.folder}`);
  console.log(`  Purpose : ${options.purpose}`);
  console.log(`  FakeId  : ${fakeId}`);
  console.log('════════════════════════════════════════════════\n');
  return {
    publicId:     fakeId,
    secureUrl:    `https://res.cloudinary.com/demo/image/upload/${fakeId}.jpg`,
    resourceType: 'image',
    format:       'jpg',
    bytes:        0,
    width:        null,
    height:       null,
    folder:       options.folder,
  };
}

// ---------------------------------------------------------------------------
// uploadBuffer — main upload function
// ---------------------------------------------------------------------------

export async function uploadBuffer(
  buffer:           Buffer,
  _mimeType:        string,
  originalFilename: string,
  options:          CloudinaryUploadOptions
): Promise<CloudinaryUploadResult> {
  ensureConfigured();

  if (!isConfigured()) {
    return devUploadResult(options, originalFilename);
  }

  const publicId = options.publicId
    ?? `${options.folder}/${options.purpose}/${randomBytes(8).toString('hex')}`;

  // Build transformation options based on purpose
  const isProfile = options.purpose === 'farmer_profile' || options.purpose === 'staff_profile';
  const transformation = isProfile
    ? [{ width: PROFILE_MAX_WIDTH, height: PROFILE_MAX_HEIGHT, crop: 'limit', quality: 'auto', fetch_format: 'auto' }]
    : [{ quality: 'auto', fetch_format: 'auto' }];

  try {
    const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder:          options.folder,
          public_id:       publicId,
          resource_type:   'image',
          overwrite:       false,
          unique_filename: false,
          transformation,
          eager:           options.eager ?? [],
          tags:            ['padp-digital', options.purpose],
        },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error('Cloudinary upload returned no result'));
            return;
          }
          resolve({
            publicId:     result.public_id,
            secureUrl:    result.secure_url,
            resourceType: result.resource_type,
            format:       result.format,
            bytes:        result.bytes,
            width:        result.width ?? null,
            height:       result.height ?? null,
            folder:       result.folder ?? options.folder,
          });
        }
      );
      uploadStream.end(buffer);
    });

    cldLog.info({ publicId: result.publicId, bytes: result.bytes }, 'Cloudinary upload succeeded');
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Never log API secret
    cldLog.error({ publicId, originalFilename, error: msg }, 'Cloudinary upload failed');
    throw new Error(`Media upload failed: ${msg}`);
  }
}

// ---------------------------------------------------------------------------
// deleteAsset
// ---------------------------------------------------------------------------

export async function deleteAsset(publicId: string): Promise<boolean> {
  ensureConfigured();

  if (!isConfigured()) {
    cldLog.info({ publicId }, '[DEV] Cloudinary delete skipped — no credentials');
    return true;
  }

  try {
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    if (result.result === 'ok' || result.result === 'not found') {
      cldLog.info({ publicId, result: result.result }, 'Cloudinary asset deleted');
      return true;
    }
    cldLog.warn({ publicId, result }, 'Cloudinary delete returned unexpected result');
    return false;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    cldLog.error({ publicId, error: msg }, 'Cloudinary delete failed');
    return false;
  }
}

// ---------------------------------------------------------------------------
// buildDeliveryUrl — generate a transformation URL from a stored public ID
// ---------------------------------------------------------------------------

export function buildDeliveryUrl(
  publicId: string,
  options?: { width?: number; height?: number; crop?: string; quality?: string }
): string {
  ensureConfigured();

  if (!isConfigured()) {
    return `https://res.cloudinary.com/demo/image/upload/${publicId}`;
  }

  return cloudinary.url(publicId, {
    secure:       true,
    quality:      options?.quality ?? 'auto',
    fetch_format: 'auto',
    ...(options?.width  ? { width:  options.width  } : {}),
    ...(options?.height ? { height: options.height } : {}),
    ...(options?.crop   ? { crop:   options.crop   } : {}),
  });
}

// ---------------------------------------------------------------------------
// folderFor — consistent Cloudinary folder paths by purpose
// ---------------------------------------------------------------------------

export function folderFor(purpose: string): string {
  const base = env.CLOUDINARY_FOLDER || 'padp-digital';
  const map: Record<string, string> = {
    FARMER_PROFILE:          `${base}/farmers/profiles`,
    STAFF_PROFILE:           `${base}/staff/profiles`,
    PROGRAMME_MEDIA:         `${base}/programmes`,
    ADVISORY_MEDIA:          `${base}/advisories`,
    FIELD_OBSERVATION:       `${base}/extension/observations`,
    EXTENSION_VISIT_EVIDENCE:`${base}/extension/visits`,
    ANNOUNCEMENT_MEDIA:      `${base}/announcements`,
    OTHER:                   `${base}/other`,
  };
  return map[purpose] ?? `${base}/other`;
}
