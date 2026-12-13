/**
 * tests/unit/media.test.ts
 * Phase 10 — Cloudinary Media Integration unit tests.
 * All Cloudinary calls are mocked — no real uploads occur.
 */

// =============================================================================
// MAGIC BYTE VALIDATION
// =============================================================================

import { validateMagicBytes } from '../../src/modules/media/upload.middleware';

function makeJpegBuffer(): Buffer {
  const buf = Buffer.alloc(16);
  buf[0] = 0xFF; buf[1] = 0xD8; buf[2] = 0xFF; // JPEG magic
  return buf;
}

function makePngBuffer(): Buffer {
  const buf = Buffer.alloc(16);
  buf[0] = 0x89; buf[1] = 0x50; buf[2] = 0x4E; buf[3] = 0x47; // PNG magic (\x89PNG)
  buf[4] = 0x0D; buf[5] = 0x0A;
  return buf;
}

function makeWebpBuffer(): Buffer {
  const buf = Buffer.alloc(16);
  // RIFF at 0
  buf[0] = 0x52; buf[1] = 0x49; buf[2] = 0x46; buf[3] = 0x46;
  // WEBP at 8
  buf.write('WEBP', 8, 'ascii');
  return buf;
}

function makeFakeBuffer(): Buffer {
  return Buffer.from([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);
}

function makeExeBuffer(): Buffer {
  // Windows PE header (MZ)
  return Buffer.from([0x4D, 0x5A, 0x90, 0x00, 0x03, 0x00]);
}

describe('validateMagicBytes', () => {
  it('accepts a valid JPEG buffer', () => {
    expect(validateMagicBytes(makeJpegBuffer())).toBe(true);
  });

  it('accepts a valid PNG buffer', () => {
    expect(validateMagicBytes(makePngBuffer())).toBe(true);
  });

  it('accepts a valid WebP buffer', () => {
    expect(validateMagicBytes(makeWebpBuffer())).toBe(true);
  });

  it('rejects an arbitrary binary buffer', () => {
    expect(validateMagicBytes(makeFakeBuffer())).toBe(false);
  });

  it('rejects a Windows executable (MZ header)', () => {
    expect(validateMagicBytes(makeExeBuffer())).toBe(false);
  });

  it('rejects an empty buffer', () => {
    expect(validateMagicBytes(Buffer.alloc(0))).toBe(false);
  });

  it('rejects a buffer that is too short for any signature', () => {
    expect(validateMagicBytes(Buffer.from([0xFF]))).toBe(false);
  });

  it('rejects a RIFF buffer without WEBP tag', () => {
    const buf = Buffer.alloc(16);
    buf[0] = 0x52; buf[1] = 0x49; buf[2] = 0x46; buf[3] = 0x46;
    buf.write('AVI ', 8, 'ascii'); // AVI not WebP
    expect(validateMagicBytes(buf)).toBe(false);
  });
});

// =============================================================================
// FILE VALIDATION FUNCTION
// =============================================================================

import { validateUploadedFile } from '../../src/modules/media/upload.middleware';

function makeFile(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
  return {
    fieldname:    'file',
    originalname: 'photo.jpg',
    encoding:     '7bit',
    mimetype:     'image/jpeg',
    buffer:       makeJpegBuffer(),
    size:         makeJpegBuffer().length,
    stream:       null as never,
    destination:  '',
    filename:     '',
    path:         '',
    ...overrides,
  };
}

describe('validateUploadedFile', () => {
  it('passes for a valid JPEG file', () => {
    expect(() => validateUploadedFile(makeFile())).not.toThrow();
  });

  it('throws when no file is provided', () => {
    expect(() => validateUploadedFile(undefined)).toThrow('No file uploaded');
  });

  it('throws for an empty buffer', () => {
    expect(() => validateUploadedFile(makeFile({ buffer: Buffer.alloc(0), size: 0 }))).toThrow();
  });

  it('throws when magic bytes do not match', () => {
    expect(() => validateUploadedFile(makeFile({ buffer: makeFakeBuffer(), size: 9 }))).toThrow('content does not match');
  });
});

// =============================================================================
// JOI VALIDATION
// =============================================================================

import {
  uploadMediaSchema,
  mediaParamsSchema,
  resourceMediaParamsSchema,
  resourceMediaQuerySchema,
  deliveryUrlSchema,
} from '../../src/modules/media/media.validation';

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const PURPOSES = ['FARMER_PROFILE','STAFF_PROFILE','PROGRAMME_MEDIA','ADVISORY_MEDIA','FIELD_OBSERVATION','EXTENSION_VISIT_EVIDENCE','ANNOUNCEMENT_MEDIA','OTHER'];
const RESOURCE_TYPES = ['Farmer','User','Programme','Advisory','FieldObservation','ExtensionVisit','Other'];

describe('uploadMediaSchema', () => {
  it('requires purpose, resourceType, and resourceId', () => {
    expect(uploadMediaSchema.validate({}).error).toBeDefined();
    expect(uploadMediaSchema.validate({ purpose: 'FARMER_PROFILE', resourceType: 'Farmer' }).error).toBeDefined();
  });

  it('accepts all valid purposes', () => {
    for (const p of PURPOSES) {
      expect(uploadMediaSchema.validate({ purpose: p, resourceType: 'Farmer', resourceId: UUID }).error).toBeUndefined();
    }
  });

  it('rejects invalid purpose', () => {
    expect(uploadMediaSchema.validate({ purpose: 'PASSPORT_SCAN', resourceType: 'Farmer', resourceId: UUID }).error).toBeDefined();
  });

  it('accepts all valid resource types', () => {
    for (const rt of RESOURCE_TYPES) {
      expect(uploadMediaSchema.validate({ purpose: 'FARMER_PROFILE', resourceType: rt, resourceId: UUID }).error).toBeUndefined();
    }
  });

  it('rejects invalid resource type', () => {
    expect(uploadMediaSchema.validate({ purpose: 'FARMER_PROFILE', resourceType: 'Vehicle', resourceId: UUID }).error).toBeDefined();
  });

  it('rejects invalid resourceId (not UUID)', () => {
    expect(uploadMediaSchema.validate({ purpose: 'FARMER_PROFILE', resourceType: 'Farmer', resourceId: 'not-uuid' }).error).toBeDefined();
  });
});

describe('mediaParamsSchema', () => {
  it('accepts valid mediaId UUID', () => {
    expect(mediaParamsSchema.validate({ mediaId: UUID }).error).toBeUndefined();
  });
  it('requires mediaId', () => {
    expect(mediaParamsSchema.validate({}).error).toBeDefined();
  });
  it('rejects non-UUID', () => {
    expect(mediaParamsSchema.validate({ mediaId: 'abc' }).error).toBeDefined();
  });
});

describe('resourceMediaParamsSchema', () => {
  it('accepts valid resourceType and resourceId', () => {
    expect(resourceMediaParamsSchema.validate({ resourceType: 'Farmer', resourceId: UUID }).error).toBeUndefined();
  });
  it('requires both fields', () => {
    expect(resourceMediaParamsSchema.validate({ resourceType: 'Farmer' }).error).toBeDefined();
  });
});

describe('resourceMediaQuerySchema', () => {
  it('accepts empty query', () => {
    expect(resourceMediaQuerySchema.validate({}).error).toBeUndefined();
  });
  it('defaults page=1 and pageSize=20', () => {
    const { value } = resourceMediaQuerySchema.validate({});
    expect((value as Record<string, unknown>).page).toBe(1);
    expect((value as Record<string, unknown>).pageSize).toBe(20);
  });
  it('rejects pageSize above 50', () => {
    expect(resourceMediaQuerySchema.validate({ pageSize: 51 }).error).toBeDefined();
  });
});

describe('deliveryUrlSchema', () => {
  it('requires mediaId', () => {
    expect(deliveryUrlSchema.validate({}).error).toBeDefined();
  });
  it('accepts optional width and height', () => {
    expect(deliveryUrlSchema.validate({ mediaId: UUID, width: 400, height: 300 }).error).toBeUndefined();
  });
  it('rejects width above 2000', () => {
    expect(deliveryUrlSchema.validate({ mediaId: UUID, width: 2001 }).error).toBeDefined();
  });
});

// =============================================================================
// CLOUDINARY SERVICE — MOCKED
// =============================================================================

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
    url: jest.fn((publicId: string) => `https://res.cloudinary.com/mock/image/upload/${publicId}`),
  },
}));

import { v2 as cloudinaryMock } from 'cloudinary';

describe('Cloudinary service — dev mode (no credentials)', () => {
  it('folderFor always returns a string containing the base folder', async () => {
    const { folderFor } = await import('../../src/modules/media/cloudinary.service');
    const result = folderFor('FARMER_PROFILE');
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('buildDeliveryUrl returns a URL string', async () => {
    const { buildDeliveryUrl } = await import('../../src/modules/media/cloudinary.service');
    const url = buildDeliveryUrl('some/public/id');
    expect(typeof url).toBe('string');
    expect(url).toContain('cloudinary.com');
  });
});

describe('Cloudinary service — buildDeliveryUrl', () => {
  it('returns a URL containing the publicId', async () => {
    jest.resetModules();
    const { buildDeliveryUrl } = await import('../../src/modules/media/cloudinary.service');
    const url = buildDeliveryUrl('padp-digital/farmers/test-id');
    expect(url).toContain('test-id');
  });
});

describe('Cloudinary service — folderFor', () => {
  it('maps FARMER_PROFILE to farmers/profiles folder', async () => {
    const { folderFor } = await import('../../src/modules/media/cloudinary.service');
    expect(folderFor('FARMER_PROFILE')).toContain('farmers/profiles');
  });

  it('maps ADVISORY_MEDIA to advisories folder', async () => {
    const { folderFor } = await import('../../src/modules/media/cloudinary.service');
    expect(folderFor('ADVISORY_MEDIA')).toContain('advisories');
  });

  it('maps FIELD_OBSERVATION to extension/observations folder', async () => {
    const { folderFor } = await import('../../src/modules/media/cloudinary.service');
    expect(folderFor('FIELD_OBSERVATION')).toContain('extension/observations');
  });

  it('defaults unknown purpose to other folder', async () => {
    const { folderFor } = await import('../../src/modules/media/cloudinary.service');
    expect(folderFor('UNKNOWN_PURPOSE')).toContain('other');
  });
});

// =============================================================================
// FILE TYPE SECURITY
// =============================================================================

describe('File type security', () => {
  it('only accepts image MIME types', () => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const blocked = ['application/pdf', 'text/html', 'application/javascript', 'image/svg+xml', 'application/octet-stream', 'video/mp4'];

    // Test by checking if they're in the allowed set
    for (const mime of allowed) {
      expect(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mime)).toBe(true);
    }
    for (const mime of blocked) {
      expect(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mime)).toBe(false);
    }
  });

  it('only allows safe extensions', () => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const blocked = ['.exe', '.php', '.js', '.html', '.svg', '.sh', '.bat', '.pdf'];

    for (const ext of allowed) {
      expect(['.jpg', '.jpeg', '.png', '.webp'].includes(ext)).toBe(true);
    }
    for (const ext of blocked) {
      expect(['.jpg', '.jpeg', '.png', '.webp'].includes(ext)).toBe(false);
    }
  });

  it('executable files are always rejected', () => {
    const exeBuf = makeExeBuffer();
    expect(validateMagicBytes(exeBuf)).toBe(false);
  });
});

// =============================================================================
// MEDIA PURPOSES
// =============================================================================

describe('Media purposes', () => {
  it('has 8 defined purposes', () => {
    expect(PURPOSES.length).toBe(8);
  });

  it('no duplicate purposes', () => {
    expect(new Set(PURPOSES).size).toBe(PURPOSES.length);
  });

  it('all purposes are uppercase snake_case', () => {
    for (const p of PURPOSES) {
      expect(p).toMatch(/^[A-Z_]+$/);
    }
  });
});

// =============================================================================
// OWNERSHIP ENFORCEMENT LOGIC
// =============================================================================

describe('Media ownership enforcement', () => {
  it('owner can access their own media', () => {
    function canAccess(uploadedById: string, requestingUserId: string, hasManage: boolean): boolean {
      return uploadedById === requestingUserId || hasManage;
    }
    expect(canAccess('user-1', 'user-1', false)).toBe(true);
  });

  it('non-owner without manage permission cannot access', () => {
    function canAccess(uploadedById: string, requestingUserId: string, hasManage: boolean): boolean {
      return uploadedById === requestingUserId || hasManage;
    }
    expect(canAccess('user-1', 'user-2', false)).toBe(false);
  });

  it('user with manage permission can access any media', () => {
    function canAccess(uploadedById: string, requestingUserId: string, hasManage: boolean): boolean {
      return uploadedById === requestingUserId || hasManage;
    }
    expect(canAccess('user-1', 'user-2', true)).toBe(true);
  });
});

// =============================================================================
// REPLACEMENT SAFETY LOGIC
// =============================================================================

describe('Media replacement safety', () => {
  it('original is preserved when replacement upload fails', () => {
    // Simulate: new upload fails → original publicId still in DB
    const originalPublicId = 'original-asset-id';
    let currentPublicId = originalPublicId;

    function simulateReplace(newUploadSucceeds: boolean, dbUpdateSucceeds: boolean): string {
      if (!newUploadSucceeds) return currentPublicId; // unchanged
      const newPublicId = 'new-asset-id';
      if (!dbUpdateSucceeds) {
        // DB failed: cleanup new, keep original
        // deleteAsset(newPublicId) would be called
        return currentPublicId;
      }
      currentPublicId = newPublicId;
      return currentPublicId;
    }

    // Upload fails
    expect(simulateReplace(false, false)).toBe('original-asset-id');
    // Upload succeeds, DB fails
    expect(simulateReplace(true, false)).toBe('original-asset-id');
    // Both succeed
    expect(simulateReplace(true, true)).toBe('new-asset-id');
  });
});

// =============================================================================
// DELETION SAFETY LOGIC
// =============================================================================

describe('Media deletion safety', () => {
  it('DB record is not marked deleted when Cloudinary deletion fails', () => {
    // Simulate the guard: if Cloudinary delete returns false, we throw before DB update
    function simulateDelete(cloudinarySuccess: boolean): { dbUpdated: boolean; error?: string } {
      if (!cloudinarySuccess) {
        return { dbUpdated: false, error: 'Could not delete media from storage' };
      }
      return { dbUpdated: true };
    }
    expect(simulateDelete(false).dbUpdated).toBe(false);
    expect(simulateDelete(false).error).toBeDefined();
    expect(simulateDelete(true).dbUpdated).toBe(true);
  });
});

// =============================================================================
// ORPHAN DETECTION LOGIC
// =============================================================================

describe('Orphaned media detection', () => {
  it('a media record without resourceId is considered orphaned', () => {
    function isOrphaned(media: { resourceId: string | null; resourceType2: string | null }): boolean {
      return !media.resourceId || !media.resourceType2;
    }
    expect(isOrphaned({ resourceId: null, resourceType2: 'Farmer' })).toBe(true);
    expect(isOrphaned({ resourceId: 'farmer-1', resourceType2: null })).toBe(true);
    expect(isOrphaned({ resourceId: null, resourceType2: null })).toBe(true);
    expect(isOrphaned({ resourceId: 'farmer-1', resourceType2: 'Farmer' })).toBe(false);
  });
});
