# MEDIA.md

> Phase 10 implementation reference — Cloudinary Image and Media Integration.

---

## 1. Module Overview

The media module (`src/modules/media/`) integrates Cloudinary as PADP Digital's centralised media storage service. All uploads are server-mediated, signed, and permission-controlled.

### Module files

| File | Purpose |
|---|---|
| `cloudinary.service.ts` | Cloudinary SDK integration — upload, delete, URL generation, folder mapping |
| `upload.middleware.ts` | Multer memory-storage middleware, MIME type filter, magic-byte validation |
| `media.service.ts` | MediaRecord CRUD, ownership checks, resource linking, cleanup |
| `media.validation.ts` | Joi schemas for all media endpoints |
| `media.controller.ts` | Thin HTTP controllers |
| `media.routes.ts` | Route definitions with RBAC and multer middleware |

---

## 2. Database Changes

### Migration: `20261213100000_phase10_media_cloudinary`

**New enum:** `media_purpose`
(FARMER_PROFILE, STAFF_PROFILE, PROGRAMME_MEDIA, ADVISORY_MEDIA, FIELD_OBSERVATION, EXTENSION_VISIT_EVIDENCE, ANNOUNCEMENT_MEDIA, OTHER)

**New table:** `media_records`

| Column | Type | Description |
|---|---|---|
| `public_id` | TEXT UNIQUE | Cloudinary public ID |
| `secure_url` | TEXT | Cloudinary HTTPS delivery URL |
| `resource_type` | TEXT | Cloudinary resource type (image) |
| `format` | TEXT | File format (jpg, png, webp) |
| `original_filename` | TEXT | Filename as supplied at upload |
| `bytes` | INTEGER | File size in bytes |
| `width` / `height` | INTEGER | Image dimensions |
| `purpose` | media_purpose | Media category |
| `folder` | TEXT | Cloudinary folder path |
| `uploaded_by_id` | TEXT | FK → users(id) |
| `resource_entity_type` | TEXT | Platform entity type (Farmer, Programme, etc.) |
| `resource_entity_id` | TEXT | Platform entity ID |
| `is_deleted` | BOOLEAN | Soft-delete flag |

---

## 3. Environment Variables

```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret         # NEVER expose to frontend
CLOUDINARY_FOLDER=padp-digital                 # Base folder for all assets
CLOUDINARY_MAX_FILE_SIZE_MB=5                  # Max upload size (MB)
```

**Development without credentials:** The service automatically enters dev-safe mode — uploads are logged to the console and a mock result is returned. The API server starts and operates normally.

**Production:** All five variables must be set. `CLOUDINARY_API_SECRET` must be set as a secret environment variable in Render, never in a file committed to version control.

---

## 4. Cloudinary Account Setup

Before using Phase 10 in production:

1. Create a Cloudinary account at https://cloudinary.com
2. Find credentials in: Cloudinary Console → Dashboard → API Keys
3. Create a folder named `padp-digital` (or the value of `CLOUDINARY_FOLDER`) in Cloudinary Media Library
4. Configure upload presets if needed (Phase 10 uses server-side signed uploads — no unsigned preset required)
5. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` as Render environment variables

**[REQUIRES PADP VALIDATION]** Confirm the Cloudinary plan tier appropriate for the expected storage and bandwidth requirements.

---

## 5. Upload Architecture

```
Client → POST /api/v1/media/upload (multipart/form-data)
            │
            ├─ authenticate middleware
            ├─ requirePermission('media.upload')
            ├─ multer.single('file')   ← memory storage, size limit, MIME filter
            ├─ validate(uploadMediaSchema, 'body')
            └─ uploadHandler
                    │
                    ├─ validateUploadedFile()  ← magic-byte check
                    ├─ uploadBuffer()          ← Cloudinary SDK upload_stream
                    │       └─ if fails: throw (no DB record created)
                    └─ prisma.mediaRecord.create()
                            └─ if fails: deleteAsset() then throw
```

**Reliability guarantee:**
- If Cloudinary upload succeeds but DB write fails → new Cloudinary asset is cleaned up, no orphan created.
- If replacement upload fails → original media is preserved unchanged.
- If Cloudinary deletion fails during delete operation → DB record is NOT marked deleted, error is returned.

---

## 6. File Validation

| Check | Method |
|---|---|
| MIME type | multer `fileFilter` (server-side, not from filename) |
| File extension | multer `fileFilter` |
| File size | multer `limits.fileSize` (env-configurable) |
| Magic bytes | `validateMagicBytes()` after multer — checks actual file content |
| Supported formats | JPEG, JPG, PNG, WebP only |

**Rejected formats include:** PDF, SVG, MP4, HTML, JavaScript, executables, and any format not in the allowlist.

---

## 7. Cloudinary Folder Structure

```
padp-digital/
  farmers/profiles/        ← FARMER_PROFILE
  staff/profiles/          ← STAFF_PROFILE
  programmes/              ← PROGRAMME_MEDIA
  advisories/              ← ADVISORY_MEDIA
  extension/observations/  ← FIELD_OBSERVATION
  extension/visits/        ← EXTENSION_VISIT_EVIDENCE
  announcements/           ← ANNOUNCEMENT_MEDIA
  other/                   ← OTHER
```

---

## 8. API Endpoints

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/media/upload` | `media.upload` | Upload a new media file |
| GET | `/api/v1/media/:mediaId` | `media.view` | Get media record and metadata |
| POST | `/api/v1/media/:mediaId/replace` | `media.upload` | Replace existing media |
| DELETE | `/api/v1/media/:mediaId` | `media.delete` | Delete media (Cloudinary + DB) |
| GET | `/api/v1/media/resource/:resourceType/:resourceId` | `media.view` | List media for a platform resource |
| GET | `/api/v1/media/admin/orphaned` | `media.manage` | List potentially orphaned media records |

### Upload request

```
POST /api/v1/media/upload
Content-Type: multipart/form-data

Field: file         (the image binary)
Field: purpose      (e.g. FARMER_PROFILE)
Field: resourceType (e.g. Farmer)
Field: resourceId   (UUID of the resource)
```

### Upload response

```json
{
  "success": true,
  "message": "Media uploaded successfully.",
  "data": {
    "id": "<uuid>",
    "publicId": "padp-digital/farmers/profiles/abc123def456",
    "secureUrl": "https://res.cloudinary.com/...",
    "format": "jpg",
    "bytes": 148291,
    "width": 800,
    "height": 800,
    "purpose": "FARMER_PROFILE",
    "uploadedBy": { "id": "...", "fullName": "Officer Name" },
    "createdAt": "2026-12-13T10:00:00.000Z"
  }
}
```

---

## 9. Permissions

| Code | Meaning |
|---|---|
| `media.upload` | Upload new media |
| `media.view` | View media records and metadata |
| `media.delete` | Delete own media |
| `media.delete_any` | Delete any media record |
| `media.manage` | Full media management (upload, replace, delete any) |
| `media.view_sensitive` | View private/restricted media |

---

## 10. Ownership and Access Rules

- A user can always view and delete their own uploaded media.
- Viewing or deleting another user's media requires `media.manage` or `media.delete_any`.
- Geographical restrictions are enforced at the resource level (e.g. a zone-scoped officer can only upload media for farmers in their zone — enforced by the caller validating resource access before calling the media service).
- Profile photos on Farmer and User records continue to use `profilePhotoUrl` and `profilePhotoId` fields — the MediaRecord system works alongside these without replacing them.

---

## 11. Image Transformations

Cloudinary transformations are applied at upload time for profile photos:
- Maximum 800×800 pixels (crop: limit)
- Quality: auto
- Format: auto (Cloudinary selects WebP/AVIF where supported)

Field observation and evidence images use:
- Quality: auto
- Format: auto
- **No dimension cropping** — agricultural evidence must retain sufficient detail for officer inspection.

---

## 12. Render Deployment

Add the following to the Render API server environment variables:
```
CLOUDINARY_CLOUD_NAME   = your_cloud_name
CLOUDINARY_API_KEY      = your_api_key
CLOUDINARY_API_SECRET   = [set as secret — never visible in logs]
CLOUDINARY_FOLDER       = padp-digital
CLOUDINARY_MAX_FILE_SIZE_MB = 5
```

Cloudinary credentials are **not** required for the email worker process.

---

## 13. Testing

```bash
npx jest tests/unit/media.test.ts --no-coverage
npx jest --no-coverage
```

| File | Tests | Coverage |
|---|---|---|
| `tests/unit/media.test.ts` | 48 | Magic bytes, file validation, Joi schemas, folder mapping, ownership logic, replacement safety, deletion safety, orphan detection, file type security |

No real Cloudinary uploads occur during tests — the SDK is mocked via `jest.mock('cloudinary')`.

---

## 14. Assumptions Requiring PADP Validation

| # | Assumption |
|---|---|
| 1 | Maximum upload size of 5 MB is appropriate for farmer profile photos and field evidence. Adjust `CLOUDINARY_MAX_FILE_SIZE_MB` if needed. |
| 2 | Only JPEG, PNG, and WebP are accepted. If PDF or other formats are needed for documents, a separate document upload workflow should be scoped and approved. |
| 3 | National ID scans and sensitive identity documents are NOT supported — there is no approved operational need or data protection basis confirmed. |
| 4 | Cloudinary plan tier must be selected based on expected storage volume and bandwidth. Free tier may be insufficient for production use. |
| 5 | Public media (programme images, advisories) vs private media (farmer profiles, field evidence) distinction — confirm whether PADP requires Cloudinary private delivery or restricted access for any media category. |
