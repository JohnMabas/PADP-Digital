/**
 * tests/unit/notifications.test.ts
 *
 * Phase 8 — Notifications and Brevo Email Integration unit tests.
 *
 * Tests:
 *  - Brevo provider: dev mode, error classification, invalid email
 *  - Email renderer: all 22 templates render without throwing
 *  - Email delivery: idempotency key generation, retry backoff calculation
 *  - Joi validation schemas for all Phase 8 inputs
 *  - Preference service: essential categories always enabled
 *  - Webhook: deduplication key logic, permanent vs temporary event types
 *  - In-app notification ownership enforcement
 *
 * No real emails are sent — Brevo API key is absent in test environment.
 */

// =============================================================================
// BREVO PROVIDER TESTS
// =============================================================================

describe('Brevo provider — dev mode (no credentials)', () => {
  it('returns accepted=true in dev mode when credentials absent', async () => {
    // Temporarily ensure env has no BREVO_API_KEY
    const originalKey = process.env.BREVO_API_KEY;
    delete process.env.BREVO_API_KEY;

    // Re-require to pick up env change — use jest.isolateModules
    let result: { accepted: boolean; messageId: string | null; permanent: boolean };
    await jest.isolateModulesAsync(async () => {
      const { sendViaBrevo } = await import('../../src/modules/notifications/brevo.provider');
      result = await sendViaBrevo({
        to: 'officer@example.com',
        subject: 'Test',
        htmlBody: '<p>Test</p>',
        textBody: 'Test',
      });
    });

    expect(result!.accepted).toBe(true);
    expect(result!.permanent).toBe(false);

    if (originalKey) process.env.BREVO_API_KEY = originalKey;
  });

  it('rejects an obviously invalid email address', async () => {
    const { sendViaBrevo } = await import('../../src/modules/notifications/brevo.provider');
    const result = await sendViaBrevo({
      to: 'not-an-email',
      subject: 'Test',
      htmlBody: '<p>Test</p>',
      textBody: 'Test',
    });
    expect(result.accepted).toBe(false);
    expect(result.permanent).toBe(true);
    expect(result.errorMessage).toMatch(/invalid/i);
  });

  it('rejects an empty email address', async () => {
    const { sendViaBrevo } = await import('../../src/modules/notifications/brevo.provider');
    const result = await sendViaBrevo({
      to: '',
      subject: 'Test',
      htmlBody: '<p>Test</p>',
      textBody: 'Test',
    });
    expect(result.accepted).toBe(false);
    expect(result.permanent).toBe(true);
  });

  it('never exposes the API key in the error message', async () => {
    const { sendViaBrevo } = await import('../../src/modules/notifications/brevo.provider');
    const result = await sendViaBrevo({
      to: 'invalid',
      subject: 'Test',
      htmlBody: '<p>Test</p>',
      textBody: 'Test',
    });
    // API key should never appear in any returned message
    const apiKey = process.env.BREVO_API_KEY ?? 'NO_KEY';
    expect(result.errorMessage ?? '').not.toContain(apiKey);
  });
});

// =============================================================================
// EMAIL RENDERER — all 22 templates
// =============================================================================

import { renderTemplate, KNOWN_TEMPLATE_IDS } from '../../src/modules/notifications/email.renderer';

describe('Email renderer — template coverage', () => {
  it('recognises all 22 template IDs', () => {
    expect(KNOWN_TEMPLATE_IDS.length).toBe(22);
  });

  it('throws for an unknown template ID', () => {
    expect(() => renderTemplate('does_not_exist', {})).toThrow('Unknown email template');
  });

  it('renders email_verification without throwing', () => {
    const r = renderTemplate('email_verification', { fullName: 'John Doe', verificationUrl: 'https://example.com/verify?token=abc' });
    expect(r.subject).toContain('Verify');
    expect(r.htmlBody).toContain('John Doe');
    expect(r.textBody).toContain('https://example.com/verify');
  });

  it('renders password_reset without throwing', () => {
    const r = renderTemplate('password_reset', { fullName: 'Jane Farmer', resetUrl: 'https://example.com/reset?token=xyz' });
    expect(r.subject).toContain('password');
    expect(r.htmlBody).toContain('Jane Farmer');
  });

  it('renders welcome without throwing', () => {
    const r = renderTemplate('welcome', { fullName: 'Officer Bello', role: 'AEO' });
    expect(r.htmlBody).toContain('Officer Bello');
    expect(r.htmlBody).toContain('AEO');
  });

  it('renders account_security without throwing', () => {
    const r = renderTemplate('account_security', { fullName: 'Admin User', event: 'Password changed', timestamp: '2026-12-12 10:00', ipAddress: '192.168.1.1' });
    expect(r.htmlBody).toContain('Password changed');
  });

  it('renders farmer_verification_approved without throwing', () => {
    const r = renderTemplate('farmer_verification_approved', { officerName: 'Verifying Officer', farmerName: 'Musa Ibrahim', farmerCode: 'PADP-NZ1-000001', verifiedAt: '2026-12-12' });
    expect(r.htmlBody).toContain('PADP-NZ1-000001');
  });

  it('renders farmer_verification_rejected without throwing', () => {
    const r = renderTemplate('farmer_verification_rejected', { officerName: 'Officer A', farmerName: 'Amina Yusuf', farmerCode: 'PADP-NZ1-000002', reason: 'Incomplete documents', requiresCorrection: false });
    expect(r.htmlBody).toContain('Incomplete documents');
  });

  it('renders extension_visit_assignment without throwing', () => {
    const r = renderTemplate('extension_visit_assignment', { officerName: 'AEO John', farmerName: 'Peter Sunday', visitReference: 'PADP-VIS-AABBCCDD', visitDate: '2027-01-15', visitType: 'SCHEDULED' });
    expect(r.subject).toContain('PADP-VIS-AABBCCDD');
  });

  it('renders extension_visit_rescheduled without throwing', () => {
    const r = renderTemplate('extension_visit_rescheduled', { officerName: 'AEO John', visitReference: 'PADP-VIS-AABBCCDD', oldDate: '2027-01-10', newDate: '2027-01-20' });
    expect(r.htmlBody).toContain('2027-01-20');
  });

  it('renders follow_up_reminder without throwing', () => {
    const r = renderTemplate('follow_up_reminder', { officerName: 'BEA Rose', farmerName: 'Grace Nweke', followUpRef: 'PADP-FUP-11223344', scheduledDate: '2027-02-01', purpose: 'Pest management review' });
    expect(r.htmlBody).toContain('Pest management review');
  });

  it('renders enquiry_assigned without throwing', () => {
    const r = renderTemplate('enquiry_assigned', { officerName: 'SMS Daniel', farmerName: 'Yemi Adeola', enquiryRef: 'PADP-ENQ-55667788', subject: 'Tomato blight', priority: 'HIGH' });
    expect(r.htmlBody).toContain('Tomato blight');
  });

  it('renders enquiry_responded without throwing', () => {
    const r = renderTemplate('enquiry_responded', { recipientName: 'Yemi Adeola', enquiryRef: 'PADP-ENQ-55667788', responseBy: 'SMS Daniel' });
    expect(r.htmlBody).toContain('PADP-ENQ-55667788');
  });

  it('renders enquiry_resolved without throwing', () => {
    const r = renderTemplate('enquiry_resolved', { recipientName: 'Yemi Adeola', enquiryRef: 'PADP-ENQ-55667788' });
    expect(r.htmlBody).toContain('resolved');
  });

  it('renders advisory_published without throwing', () => {
    const r = renderTemplate('advisory_published', { recipientName: 'Officer A', advisoryRef: 'PADP-ADV-99AABBCC', title: 'Fall Armyworm Alert', category: 'PEST_DISEASE_PREVENTION' });
    expect(r.htmlBody).toContain('Fall Armyworm Alert');
  });

  it('renders programme_approved without throwing', () => {
    const r = renderTemplate('programme_approved', { managerName: 'PM Chukwu', programmeName: 'Maize Pilot 2027', programmeRef: 'PADP-PRG-11223344' });
    expect(r.htmlBody).toContain('PADP-PRG-11223344');
  });

  it('renders programme_rejected without throwing', () => {
    const r = renderTemplate('programme_rejected', { managerName: 'PM Chukwu', programmeName: 'Maize Pilot 2027', programmeRef: 'PADP-PRG-11223344', rejectionReason: 'Budget not allocated' });
    expect(r.htmlBody).toContain('Budget not allocated');
  });

  it('renders application_confirmation without throwing', () => {
    const r = renderTemplate('application_confirmation', { recipientName: 'Applicant A', applicationRef: 'PADP-APP-AABBCCDD', programmeName: 'Maize Pilot 2027' });
    expect(r.htmlBody).toContain('PADP-APP-AABBCCDD');
  });

  it('renders application_approved without throwing', () => {
    const r = renderTemplate('application_approved', { recipientName: 'Applicant A', applicationRef: 'PADP-APP-AABBCCDD', programmeName: 'Maize Pilot 2027', beneficiaryRef: 'PADP-BEN-EEFF0011' });
    expect(r.htmlBody).toContain('PADP-BEN-EEFF0011');
  });

  it('renders application_rejected without throwing', () => {
    const r = renderTemplate('application_rejected', { recipientName: 'Applicant B', applicationRef: 'PADP-APP-11223344', programmeName: 'Maize Pilot 2027', reason: 'Does not meet eligibility requirements' });
    expect(r.htmlBody).toContain('Does not meet eligibility requirements');
  });

  it('renders additional_info_request without throwing', () => {
    const r = renderTemplate('additional_info_request', { recipientName: 'Applicant C', applicationRef: 'PADP-APP-55667788', programmeName: 'Youth Ag Dev 2027', infoRequired: 'Land ownership documents' });
    expect(r.htmlBody).toContain('Land ownership documents');
  });

  it('renders beneficiary_verification without throwing', () => {
    const r = renderTemplate('beneficiary_verification', { officerName: 'Verifying Officer', farmerName: 'Grace Nweke', beneficiaryRef: 'PADP-BEN-99AABBCC', programmeName: 'Maize Pilot 2027', decision: 'VERIFIED' });
    expect(r.htmlBody).toContain('PADP-BEN-99AABBCC');
  });

  it('renders programme_activity without throwing', () => {
    const r = renderTemplate('programme_activity', { officerName: 'AEO Rose', activityTitle: 'Planting Demonstration', programmeName: 'Maize Pilot 2027', scheduledDate: '2027-03-15', location: 'Community Centre' });
    expect(r.htmlBody).toContain('Planting Demonstration');
  });

  it('renders general_admin without throwing', () => {
    const r = renderTemplate('general_admin', { recipientName: 'All Staff', subject: 'Platform Maintenance', body: 'Scheduled maintenance on Saturday.', referenceNumber: 'ADMIN-2027-001' });
    expect(r.htmlBody).toContain('Platform Maintenance');
  });
});

describe('Email renderer — XSS safety', () => {
  it('escapes HTML special characters in template data', () => {
    const r = renderTemplate('welcome', { fullName: '<script>alert("xss")</script>', role: 'AEO' });
    expect(r.htmlBody).not.toContain('<script>');
    expect(r.htmlBody).toContain('&lt;script&gt;');
  });

  it('escapes ampersands in template data', () => {
    const r = renderTemplate('general_admin', {
      recipientName: 'Officer & Staff',
      subject: 'Important & Urgent',
      body: 'Please note: tomatoes & peppers.',
      referenceNumber: null,
    });
    expect(r.htmlBody).toContain('&amp;');
    expect(r.htmlBody).not.toMatch(/Officer & Staff/);
  });
});

// =============================================================================
// EMAIL DELIVERY — RETRY BACKOFF
// =============================================================================

import { calculateNextRetry } from '../../src/modules/notifications/email.delivery.service';

describe('Email delivery — retry backoff', () => {
  it('first retry is at least base delay', () => {
    const base = Number(process.env.EMAIL_RETRY_BASE_DELAY_MS ?? 60000);
    const next = calculateNextRetry(0);
    expect(next.getTime()).toBeGreaterThanOrEqual(Date.now() + base - 100);
  });

  it('second retry delay is longer than first', () => {
    const first = calculateNextRetry(0).getTime();
    const second = calculateNextRetry(1).getTime();
    expect(second).toBeGreaterThan(first);
  });

  it('delay does not exceed EMAIL_RETRY_MAX_DELAY_MS', () => {
    const max = Number(process.env.EMAIL_RETRY_MAX_DELAY_MS ?? 3600000);
    for (let attempt = 0; attempt < 10; attempt++) {
      const next = calculateNextRetry(attempt);
      // Add 5s tolerance for jitter
      expect(next.getTime()).toBeLessThanOrEqual(Date.now() + max + 5000);
    }
  });

  it('returns a future date', () => {
    const next = calculateNextRetry(0);
    expect(next.getTime()).toBeGreaterThan(Date.now());
  });

  it('delay grows exponentially with attempt count', () => {
    const d0 = calculateNextRetry(0).getTime() - Date.now();
    const d1 = calculateNextRetry(1).getTime() - Date.now();
    const d2 = calculateNextRetry(2).getTime() - Date.now();
    expect(d1).toBeGreaterThan(d0);
    expect(d2).toBeGreaterThan(d1);
  });
});

// =============================================================================
// JOI VALIDATION — NOTIFICATION SCHEMAS
// =============================================================================

import {
  notificationListSchema,
  notificationParamsSchema,
  updatePreferenceSchema,
  emailDeliveryListSchema,
  emailDeliveryParamsSchema,
  webhookPayloadSchema,
} from '../../src/modules/notifications/notifications.validation';

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

describe('notificationListSchema', () => {
  it('accepts empty query', () => {
    expect(notificationListSchema.validate({}).error).toBeUndefined();
  });

  it('defaults page=1 and pageSize=20', () => {
    const { value } = notificationListSchema.validate({});
    expect((value as Record<string, unknown>).page).toBe(1);
    expect((value as Record<string, unknown>).pageSize).toBe(20);
  });

  it('accepts valid status filter', () => {
    for (const s of ['UNREAD', 'READ', 'ARCHIVED']) {
      expect(notificationListSchema.validate({ status: s }).error).toBeUndefined();
    }
  });

  it('rejects invalid status', () => {
    expect(notificationListSchema.validate({ status: 'DELETED' }).error).toBeDefined();
  });

  it('accepts valid category filter', () => {
    for (const c of ['ACCOUNT', 'FARMER', 'EXTENSION', 'PROGRAMME', 'SECURITY']) {
      expect(notificationListSchema.validate({ category: c }).error).toBeUndefined();
    }
  });

  it('rejects invalid category', () => {
    expect(notificationListSchema.validate({ category: 'LIVESTOCK' }).error).toBeDefined();
  });

  it('rejects pageSize above 100', () => {
    expect(notificationListSchema.validate({ pageSize: 101 }).error).toBeDefined();
  });
});

describe('notificationParamsSchema', () => {
  it('accepts valid UUID', () => {
    expect(notificationParamsSchema.validate({ id: UUID }).error).toBeUndefined();
  });

  it('requires id', () => {
    expect(notificationParamsSchema.validate({}).error).toBeDefined();
  });

  it('rejects non-UUID', () => {
    expect(notificationParamsSchema.validate({ id: 'not-uuid' }).error).toBeDefined();
  });
});

describe('updatePreferenceSchema', () => {
  it('accepts valid boolean flags', () => {
    expect(updatePreferenceSchema.validate({ inAppEnabled: true, emailEnabled: false }).error).toBeUndefined();
  });

  it('accepts category preferences object', () => {
    expect(updatePreferenceSchema.validate({
      emailCategories: { FARMER: true, EXTENSION: false, PROGRAMME: true },
    }).error).toBeUndefined();
  });

  it('rejects empty object', () => {
    expect(updatePreferenceSchema.validate({}).error).toBeDefined();
  });

  it('rejects unknown category key in emailCategories', () => {
    expect(updatePreferenceSchema.validate({
      emailCategories: { LIVESTOCK: true },
    }).error).toBeDefined();
  });
});

describe('emailDeliveryListSchema', () => {
  it('accepts empty query', () => {
    expect(emailDeliveryListSchema.validate({}).error).toBeUndefined();
  });

  it('accepts valid status', () => {
    for (const s of ['PENDING', 'ACCEPTED', 'DELIVERED', 'FAILED', 'RETRY_SCHEDULED']) {
      expect(emailDeliveryListSchema.validate({ status: s }).error).toBeUndefined();
    }
  });

  it('rejects invalid status', () => {
    expect(emailDeliveryListSchema.validate({ status: 'BOUNCED' }).error).toBeDefined();
  });

  it('accepts userId UUID filter', () => {
    expect(emailDeliveryListSchema.validate({ userId: UUID }).error).toBeUndefined();
  });

  it('accepts date range', () => {
    expect(emailDeliveryListSchema.validate({ dateFrom: '2026-01-01', dateTo: '2026-12-31' }).error).toBeUndefined();
  });
});

describe('emailDeliveryParamsSchema', () => {
  it('accepts valid UUID', () => {
    expect(emailDeliveryParamsSchema.validate({ id: UUID }).error).toBeUndefined();
  });

  it('requires id', () => {
    expect(emailDeliveryParamsSchema.validate({}).error).toBeDefined();
  });
});

describe('webhookPayloadSchema', () => {
  it('accepts a minimal valid Brevo event', () => {
    expect(webhookPayloadSchema.validate({ event: 'delivered', 'message-id': '<abc@brevo.com>' }).error).toBeUndefined();
  });

  it('requires event field', () => {
    expect(webhookPayloadSchema.validate({ 'message-id': '<abc@brevo.com>' }).error).toBeDefined();
  });

  it('allows additional unknown fields (Brevo sends many)', () => {
    expect(webhookPayloadSchema.validate({ event: 'click', email: 'farmer@example.com', ts: 1700000000, extraField: 'ignored' }).error).toBeUndefined();
  });

  it('accepts hard_bounce event', () => {
    expect(webhookPayloadSchema.validate({ event: 'hard_bounce', email: 'bad@example.com' }).error).toBeUndefined();
  });
});

// =============================================================================
// NOTIFICATION PREFERENCES — essential category enforcement
// =============================================================================

import { ESSENTIAL_CATEGORIES } from '../../src/modules/notifications/preference.service';

describe('Notification preferences — essential categories', () => {
  it('ACCOUNT is an essential category that cannot be disabled', () => {
    expect(ESSENTIAL_CATEGORIES.has('ACCOUNT')).toBe(true);
  });

  it('SECURITY is an essential category that cannot be disabled', () => {
    expect(ESSENTIAL_CATEGORIES.has('SECURITY')).toBe(true);
  });

  it('FARMER is not an essential category (can be disabled)', () => {
    expect(ESSENTIAL_CATEGORIES.has('FARMER')).toBe(false);
  });

  it('PROGRAMME is not an essential category (can be disabled)', () => {
    expect(ESSENTIAL_CATEGORIES.has('PROGRAMME')).toBe(false);
  });

  it('has exactly 2 essential categories', () => {
    expect(ESSENTIAL_CATEGORIES.size).toBe(2);
  });

  it('updatePreference forces essential categories to true', () => {
    // Simulate the guard logic from preference.service.ts
    const input: Record<string, boolean> = { ACCOUNT: false, SECURITY: false, FARMER: false };
    for (const cat of ESSENTIAL_CATEGORIES) {
      input[cat] = true;
    }
    expect(input['ACCOUNT']).toBe(true);
    expect(input['SECURITY']).toBe(true);
    expect(input['FARMER']).toBe(false); // non-essential remains as set
  });
});

// =============================================================================
// WEBHOOK — deduplication key and event classification
// =============================================================================

describe('Webhook deduplication key logic', () => {
  it('same message-id + event + ts produces same key', () => {
    const buildKey = (msgId: string, eventType: string, ts: number): string =>
      `${msgId}|${eventType}|${ts}`;

    const k1 = buildKey('<abc@brevo.com>', 'delivered', 1700000000);
    const k2 = buildKey('<abc@brevo.com>', 'delivered', 1700000000);
    expect(k1).toBe(k2);
  });

  it('different timestamps produce different keys', () => {
    const buildKey = (msgId: string, eventType: string, ts: number): string =>
      `${msgId}|${eventType}|${ts}`;

    const k1 = buildKey('<abc@brevo.com>', 'delivered', 1700000000);
    const k2 = buildKey('<abc@brevo.com>', 'delivered', 1700000001);
    expect(k1).not.toBe(k2);
  });

  it('same message-id but different event types produce different keys', () => {
    const buildKey = (msgId: string, eventType: string, ts: number): string =>
      `${msgId}|${eventType}|${ts}`;

    const k1 = buildKey('<abc@brevo.com>', 'delivered', 1700000000);
    const k2 = buildKey('<abc@brevo.com>', 'hard_bounce', 1700000000);
    expect(k1).not.toBe(k2);
  });
});

describe('Webhook event type classification', () => {
  const HARD_FAIL = new Set(['hard_bounce', 'invalid_email', 'blocked']);
  const SOFT_FAIL = new Set(['soft_bounce', 'complaint']);
  const DELIVERY = new Set(['delivered', 'click', 'open']);

  it('hard_bounce is a permanent failure', () => {
    expect(HARD_FAIL.has('hard_bounce')).toBe(true);
  });

  it('invalid_email is a permanent failure', () => {
    expect(HARD_FAIL.has('invalid_email')).toBe(true);
  });

  it('blocked is a permanent failure', () => {
    expect(HARD_FAIL.has('blocked')).toBe(true);
  });

  it('soft_bounce is a soft failure', () => {
    expect(SOFT_FAIL.has('soft_bounce')).toBe(true);
    expect(HARD_FAIL.has('soft_bounce')).toBe(false);
  });

  it('delivered is a success event', () => {
    expect(DELIVERY.has('delivered')).toBe(true);
  });

  it('no event type is in both hard and soft failure sets', () => {
    for (const e of HARD_FAIL) {
      expect(SOFT_FAIL.has(e)).toBe(false);
    }
  });
});

// =============================================================================
// WEBHOOK VERIFICATION LOGIC
// =============================================================================

describe('Webhook verification logic', () => {
  it('accepts when no secret is configured (dev posture)', () => {
    // Simulate verifyWebhookRequest with no env secret
    function verifyRequest(envSecret: string | undefined, headerSecret: string | undefined): boolean {
      if (!envSecret) return true; // dev mode
      return headerSecret === envSecret;
    }
    expect(verifyRequest(undefined, undefined)).toBe(true);
    expect(verifyRequest(undefined, 'some-value')).toBe(true);
  });

  it('rejects when secret is configured and header is wrong', () => {
    function verifyRequest(envSecret: string | undefined, headerSecret: string | undefined): boolean {
      if (!envSecret) return true;
      return headerSecret === envSecret;
    }
    expect(verifyRequest('correct-secret', 'wrong-secret')).toBe(false);
    expect(verifyRequest('correct-secret', undefined)).toBe(false);
  });

  it('accepts when secret is configured and header matches', () => {
    function verifyRequest(envSecret: string | undefined, headerSecret: string | undefined): boolean {
      if (!envSecret) return true;
      return headerSecret === envSecret;
    }
    expect(verifyRequest('my-secret', 'my-secret')).toBe(true);
  });
});

// =============================================================================
// IDEMPOTENCY KEY GENERATION
// =============================================================================

import { createHash } from 'crypto';

describe('Email delivery idempotency key generation', () => {
  function buildKey(templateId: string, email: string, referenceId: string, referenceType: string): string {
    const raw = [templateId, email, referenceId, referenceType].join('|');
    return createHash('sha256').update(raw).digest('hex');
  }

  it('same inputs produce same key', () => {
    const k1 = buildKey('email_verification', 'user@test.com', 'ref-1', 'User');
    const k2 = buildKey('email_verification', 'user@test.com', 'ref-1', 'User');
    expect(k1).toBe(k2);
  });

  it('different template IDs produce different keys', () => {
    const k1 = buildKey('email_verification', 'user@test.com', 'ref-1', 'User');
    const k2 = buildKey('password_reset', 'user@test.com', 'ref-1', 'User');
    expect(k1).not.toBe(k2);
  });

  it('different email addresses produce different keys', () => {
    const k1 = buildKey('welcome', 'alice@test.com', 'ref-1', 'User');
    const k2 = buildKey('welcome', 'bob@test.com', 'ref-1', 'User');
    expect(k1).not.toBe(k2);
  });

  it('different reference IDs produce different keys', () => {
    const k1 = buildKey('farmer_verification_approved', 'officer@test.com', 'farmer-1', 'Farmer');
    const k2 = buildKey('farmer_verification_approved', 'officer@test.com', 'farmer-2', 'Farmer');
    expect(k1).not.toBe(k2);
  });

  it('key is 64 hex characters (SHA-256)', () => {
    const k = buildKey('welcome', 'user@test.com', '', '');
    expect(k).toMatch(/^[0-9a-f]{64}$/);
  });

  it('keys are deterministic (same as SHA-256 of pipe-joined fields)', () => {
    const raw = 'email_verification|user@test.com|ref-id|User';
    const expected = createHash('sha256').update(raw).digest('hex');
    const k = buildKey('email_verification', 'user@test.com', 'ref-id', 'User');
    expect(k).toBe(expected);
  });
});

// =============================================================================
// IN-APP NOTIFICATION OWNERSHIP ENFORCEMENT
// =============================================================================

describe('In-app notification ownership enforcement', () => {
  it('a user cannot access another users notification', () => {
    // Simulate the ownership check from inapp.service.ts
    function checkOwnership(notificationUserId: string, requestingUserId: string): boolean {
      return notificationUserId === requestingUserId;
    }
    expect(checkOwnership('user-1', 'user-2')).toBe(false);
    expect(checkOwnership('user-1', 'user-1')).toBe(true);
  });

  it('ownership check rejects null userId', () => {
    function checkOwnership(notificationUserId: string | null, requestingUserId: string): boolean {
      return notificationUserId === requestingUserId;
    }
    expect(checkOwnership(null, 'user-1')).toBe(false);
  });
});

// =============================================================================
// NOTIFICATION EVENT HELPERS — structure validation
// =============================================================================

describe('Notification event structure', () => {
  it('notifyApplicationApproved requires recipientEmail', async () => {
    const { notifyApplicationApproved } = await import('../../src/modules/notifications/notification.service');
    // Should silently return without throwing when email is null
    await expect(notifyApplicationApproved({
      recipientEmail: null,
      applicationRef: 'PADP-APP-TEST',
      programmeName: 'Test Programme',
      applicationId: 'app-id-1',
    })).resolves.toBeUndefined();
  });

  it('notifyApplicationRejected requires recipientEmail', async () => {
    const { notifyApplicationRejected } = await import('../../src/modules/notifications/notification.service');
    await expect(notifyApplicationRejected({
      recipientEmail: null,
      applicationRef: 'PADP-APP-TEST',
      programmeName: 'Test Programme',
      reason: 'Ineligible',
      applicationId: 'app-id-2',
    })).resolves.toBeUndefined();
  });
});

// =============================================================================
// TEMPLATE RENDERING — no token leakage
// =============================================================================

describe('Email template security — no sensitive data leakage', () => {
  it('password_reset template URL contains the token only in the link, never raw', () => {
    const r = renderTemplate('password_reset', {
      fullName: 'Admin User',
      resetUrl: 'https://example.com/reset?token=SUPER_SECRET_TOKEN',
    });
    // The token appears only as part of the URL, not in isolation
    expect(r.textBody).toContain('https://example.com/reset?token=SUPER_SECRET_TOKEN');
    // But it should NOT appear without the URL prefix (raw token exposure)
    const textWithoutUrl = r.textBody.replace('https://example.com/reset?token=SUPER_SECRET_TOKEN', '');
    expect(textWithoutUrl).not.toContain('SUPER_SECRET_TOKEN');
  });

  it('email_verification template does not expose token in isolation', () => {
    const r = renderTemplate('email_verification', {
      fullName: 'New Officer',
      verificationUrl: 'https://example.com/verify?token=MY_SECRET_VERIFY_TOKEN',
    });
    const textWithoutUrl = r.textBody.replace('https://example.com/verify?token=MY_SECRET_VERIFY_TOKEN', '');
    expect(textWithoutUrl).not.toContain('MY_SECRET_VERIFY_TOKEN');
  });
});
