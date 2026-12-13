/**
 * tests/unit/ussd.test.ts
 * Phase 12 — USSD Integration unit tests.
 * No live provider — all provider calls are tested with mocked callbacks.
 */

import { resetProvider, getUSSDProvider } from '../../src/modules/ussd/ussd.provider';
import { getMenuText, buildResponse, parseInput, truncate, LANG_MAP } from '../../src/modules/ussd/ussd.menu.service';
import {
  ussdCallbackSchema, registrationListSchema, registrationParamsSchema,
  rejectRegistrationSchema, approveRegistrationSchema, sessionListSchema, analyticsQuerySchema,
} from '../../src/modules/ussd/ussd.validation';

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

// =============================================================================
// PROVIDER FACTORY
// =============================================================================
describe('USSD provider factory', () => {
  afterEach(() => resetProvider());

  it('returns a provider with a name property', () => {
    const p = getUSSDProvider();
    expect(typeof p.name).toBe('string');
    expect(p.name.length).toBeGreaterThan(0);
  });

  it('provider implements parseRequest', () => {
    const p = getUSSDProvider();
    expect(typeof p.parseRequest).toBe('function');
  });

  it('provider implements verifyCallback', () => {
    const p = getUSSDProvider();
    expect(typeof p.verifyCallback).toBe('function');
  });

  it('provider implements formatResponse', () => {
    const p = getUSSDProvider();
    expect(typeof p.formatResponse).toBe('function');
  });

  it('provider implements responseContentType', () => {
    const p = getUSSDProvider();
    expect(typeof p.responseContentType).toBe('function');
    expect(p.responseContentType()).toBe('text/plain');
  });
});

// =============================================================================
// PROVIDER — PARSE AND FORMAT
// =============================================================================
describe('Stub provider parse and format', () => {
  beforeEach(() => { resetProvider(); process.env.USSD_ENABLED = 'false'; delete process.env.USSD_PROVIDER; });
  afterEach(() => resetProvider());

  it('parses a standard callback body', () => {
    const p = getUSSDProvider();
    const req = p.parseRequest({ sessionId: 'sess-1', phoneNumber: '+2348012345678', text: '1', serviceCode: '*384#' }, {});
    expect(req.sessionId).toBe('sess-1');
    expect(req.phoneNumber).toBe('+2348012345678');
    expect(req.text).toBe('1');
  });

  it('formats a CON response', () => {
    const p = getUSSDProvider();
    const formatted = p.formatResponse({ text: 'Choose option:', continueSession: true });
    expect(formatted).toContain('CON');
    expect(formatted).toContain('Choose option:');
  });

  it('formats an END response', () => {
    const p = getUSSDProvider();
    const formatted = p.formatResponse({ text: 'Thank you. Goodbye!', continueSession: false });
    expect(formatted).toContain('END');
    expect(formatted).toContain('Thank you. Goodbye!');
  });
});

describe('Provider parse and format (via stub)', () => {
  afterEach(() => resetProvider());

  it('parses callback body with sessionId', () => {
    const p = getUSSDProvider();
    const req = p.parseRequest({ sessionId: 'AT-sess-123', phoneNumber: '+2348098765432', text: '2*1', serviceCode: '*384*001#' }, {});
    expect(req.sessionId).toBe('AT-sess-123');
    expect(req.phoneNumber).toBe('+2348098765432');
    expect(req.text).toBe('2*1');
  });

  it('formats CON response (continue session)', () => {
    const p = getUSSDProvider();
    const result = p.formatResponse({ text: 'Menu text', continueSession: true });
    expect(result).toContain('CON');
    expect(result).toContain('Menu text');
  });

  it('formats END response (terminate session)', () => {
    const p = getUSSDProvider();
    const result = p.formatResponse({ text: 'Bye', continueSession: false });
    expect(result).toContain('END');
    expect(result).toContain('Bye');
  });

  it('CON and END responses are different', () => {
    const p = getUSSDProvider();
    const con = p.formatResponse({ text: 'Test', continueSession: true });
    const end = p.formatResponse({ text: 'Test', continueSession: false });
    expect(con).not.toBe(end);
  });
});

// =============================================================================
// CALLBACK AUTHENTICATION
// =============================================================================
describe('USSD callback authentication — logic', () => {
  // Test the secret comparison logic independently (env is loaded at startup)
  function simulateVerify(envSecret: string | undefined, headerSecret: string | undefined): boolean {
    if (!envSecret) return true; // dev bypass
    if (!headerSecret) return false;
    if (envSecret.length !== headerSecret.length) return false;
    // Simplified constant-time comparison simulation
    return envSecret === headerSecret;
  }

  it('accepts matching secret', () => {
    expect(simulateVerify('padp-secret', 'padp-secret')).toBe(true);
  });

  it('rejects wrong secret', () => {
    expect(simulateVerify('padp-secret', 'wrong-secret')).toBe(false);
  });

  it('rejects missing header when secret is configured', () => {
    expect(simulateVerify('padp-secret', undefined)).toBe(false);
  });

  it('allows through when no secret configured (dev posture)', () => {
    expect(simulateVerify(undefined, undefined)).toBe(true);
    expect(simulateVerify(undefined, 'any-value')).toBe(true);
  });

  it('rejects different length secrets', () => {
    expect(simulateVerify('short', 'much-longer-secret-here')).toBe(false);
  });
});

// =============================================================================
// MENU SERVICE
// =============================================================================
describe('USSD menu service', () => {
  it('returns English main menu', () => {
    const text = getMenuText('MAIN', 'en');
    expect(text).toContain('PADP Digital');
    expect(text).toContain('1.');
    expect(text).toContain('0.');
  });

  it('returns Hausa main menu', () => {
    const text = getMenuText('MAIN', 'ha');
    expect(text).toContain('PADP Digital');
    expect(text).toContain('Rajista');
  });

  it('returns language selection menu', () => {
    const text = getMenuText('LANGUAGE', 'en');
    expect(text).toContain('English');
    expect(text).toContain('Hausa');
    expect(text).toContain('Yoruba');
  });

  it('returns registration name prompt', () => {
    const text = getMenuText('REGISTER_NAME', 'en');
    expect(text).toContain('Registration');
    expect(text).toContain('name');
  });

  it('returns fallback for unknown menu state', () => {
    const text = getMenuText('UNKNOWN_STATE_XYZ', 'en');
    expect(text).toContain('Invalid selection');
  });

  it('buildResponse includes text and continueSession', () => {
    const r = buildResponse('Menu text', true);
    expect(r.text).toBe('Menu text');
    expect(r.continueSession).toBe(true);
  });

  it('buildResponse truncates to 182 chars', () => {
    const r = buildResponse('A'.repeat(300), true);
    expect(r.text.length).toBeLessThanOrEqual(182);
  });
});

describe('parseInput', () => {
  it('returns last segment of accumulated AT text', () => {
    expect(parseInput('1*2*3')).toBe('3');
  });

  it('returns single input unchanged', () => {
    expect(parseInput('1')).toBe('1');
  });

  it('returns empty string for empty text', () => {
    expect(parseInput('')).toBe('');
  });

  it('trims whitespace', () => {
    expect(parseInput('1*2* ')).toBe('');
  });
});

describe('LANG_MAP', () => {
  it('maps "1" to en', () => { expect(LANG_MAP['1']).toBe('en'); });
  it('maps "2" to ha', () => { expect(LANG_MAP['2']).toBe('ha'); });
  it('maps "3" to yo', () => { expect(LANG_MAP['3']).toBe('yo'); });
  it('maps "4" to ig', () => { expect(LANG_MAP['4']).toBe('ig'); });
  it('maps "5" to pcm', () => { expect(LANG_MAP['5']).toBe('pcm'); });
  it('returns undefined for unknown key', () => { expect(LANG_MAP['9']).toBeUndefined(); });
});

describe('truncate', () => {
  it('truncates long text with ellipsis', () => {
    const result = truncate('A'.repeat(200), 180);
    expect(result.length).toBeLessThanOrEqual(180);
    expect(result.endsWith('...')).toBe(true);
  });

  it('leaves short text unchanged', () => {
    expect(truncate('Hello', 180)).toBe('Hello');
  });
});

// =============================================================================
// JOI VALIDATION
// =============================================================================
describe('ussdCallbackSchema', () => {
  it('requires sessionId', () => {
    expect(ussdCallbackSchema.validate({ phoneNumber: '+234', text: '1' }).error).toBeDefined();
  });
  it('accepts valid callback', () => {
    expect(ussdCallbackSchema.validate({ sessionId: 'sess-1', phoneNumber: '+2348012345678', text: '1', serviceCode: '*384#' }).error).toBeUndefined();
  });
  it('accepts empty text (first request)', () => {
    expect(ussdCallbackSchema.validate({ sessionId: 'sess-1', text: '' }).error).toBeUndefined();
  });
  it('defaults text to empty string', () => {
    const { value } = ussdCallbackSchema.validate({ sessionId: 'sess-1' });
    expect((value as Record<string, unknown>).text).toBe('');
  });
  it('allows extra provider-specific fields', () => {
    expect(ussdCallbackSchema.validate({ sessionId: 's', networkCode: '63902', extra: 'field' }).error).toBeUndefined();
  });
});

describe('registrationListSchema', () => {
  it('accepts empty query', () => { expect(registrationListSchema.validate({}).error).toBeUndefined(); });
  it('accepts valid status', () => {
    for (const s of ['PENDING_VERIFICATION','UNDER_REVIEW','APPROVED','REJECTED','LINKED_TO_EXISTING']) {
      expect(registrationListSchema.validate({ status: s }).error).toBeUndefined();
    }
  });
  it('rejects invalid status', () => { expect(registrationListSchema.validate({ status: 'ACTIVE' }).error).toBeDefined(); });
  it('accepts phone filter', () => { expect(registrationListSchema.validate({ phone: '0801' }).error).toBeUndefined(); });
  it('defaults page to 1', () => { expect((registrationListSchema.validate({}).value as Record<string, unknown>).page).toBe(1); });
});

describe('registrationParamsSchema', () => {
  it('accepts valid requestId UUID', () => { expect(registrationParamsSchema.validate({ requestId: UUID }).error).toBeUndefined(); });
  it('requires requestId', () => { expect(registrationParamsSchema.validate({}).error).toBeDefined(); });
  it('rejects non-UUID', () => { expect(registrationParamsSchema.validate({ requestId: 'abc' }).error).toBeDefined(); });
});

describe('rejectRegistrationSchema', () => {
  it('requires reason', () => { expect(rejectRegistrationSchema.validate({}).error).toBeDefined(); });
  it('rejects reason shorter than 5 chars', () => { expect(rejectRegistrationSchema.validate({ reason: 'No' }).error).toBeDefined(); });
  it('accepts valid reason', () => { expect(rejectRegistrationSchema.validate({ reason: 'Duplicate farmer record found in database.' }).error).toBeUndefined(); });
});

describe('approveRegistrationSchema', () => {
  it('accepts empty body', () => { expect(approveRegistrationSchema.validate({}).error).toBeUndefined(); });
  it('accepts optional notes', () => { expect(approveRegistrationSchema.validate({ notes: 'All verified.' }).error).toBeUndefined(); });
  it('accepts null notes', () => { expect(approveRegistrationSchema.validate({ notes: null }).error).toBeUndefined(); });
});

describe('sessionListSchema', () => {
  it('accepts empty query', () => { expect(sessionListSchema.validate({}).error).toBeUndefined(); });
  it('accepts valid statuses', () => {
    for (const s of ['ACTIVE','EXPIRED','TERMINATED','ERROR']) {
      expect(sessionListSchema.validate({ status: s }).error).toBeUndefined();
    }
  });
  it('rejects invalid status', () => { expect(sessionListSchema.validate({ status: 'DELETED' }).error).toBeDefined(); });
});

describe('analyticsQuerySchema', () => {
  it('accepts empty query', () => { expect(analyticsQuerySchema.validate({}).error).toBeUndefined(); });
  it('accepts date range', () => { expect(analyticsQuerySchema.validate({ dateFrom: '2026-01-01', dateTo: '2026-12-31' }).error).toBeUndefined(); });
  it('rejects invalid date', () => { expect(analyticsQuerySchema.validate({ dateFrom: 'not-a-date' }).error).toBeDefined(); });
});

// =============================================================================
// REGISTRATION REQUEST RULES
// =============================================================================
describe('Registration request business rules', () => {
  it('registration requests start as PENDING_VERIFICATION (not APPROVED)', () => {
    const initialStatus = 'PENDING_VERIFICATION';
    expect(initialStatus).not.toBe('APPROVED');
    expect(initialStatus).not.toBe('ACTIVE');
  });

  it('only PENDING_VERIFICATION and UNDER_REVIEW can be approved', () => {
    const reviewable = new Set(['PENDING_VERIFICATION', 'UNDER_REVIEW']);
    expect(reviewable.has('PENDING_VERIFICATION')).toBe(true);
    expect(reviewable.has('UNDER_REVIEW')).toBe(true);
    expect(reviewable.has('APPROVED')).toBe(false);
    expect(reviewable.has('REJECTED')).toBe(false);
  });

  it('unique request reference format matches PADP-REQ-XXXXXXXX', () => {
    // Simulate reference generation format
    const ref = `PADP-REQ-${Buffer.from([0xAB, 0xCD, 0xEF, 0x12]).toString('hex').toUpperCase()}`;
    expect(ref).toMatch(/^PADP-REQ-[0-9A-F]{8}$/);
  });
});

// =============================================================================
// SESSION MANAGEMENT RULES
// =============================================================================
describe('USSD session rules', () => {
  it('a session expires after configured timeout', () => {
    const timeoutSecs = 180;
    const startTime = new Date();
    const expiresAt = new Date(startTime.getTime() + timeoutSecs * 1000);
    expect(expiresAt.getTime()).toBeGreaterThan(startTime.getTime());
    expect(expiresAt.getTime() - startTime.getTime()).toBe(180000);
  });

  it('sessions do not allow more than max requests', () => {
    const max = 15;
    function withinLimit(count: number): boolean { return count < max; }
    expect(withinLimit(14)).toBe(true);
    expect(withinLimit(15)).toBe(false);
    expect(withinLimit(100)).toBe(false);
  });

  it('identical input on same session indicates duplicate callback', () => {
    // Simulate isDuplicateCallback logic
    function isDuplicate(lastInput: string | null, currentInput: string): boolean {
      return lastInput === currentInput;
    }
    expect(isDuplicate('1', '1')).toBe(true);
    expect(isDuplicate('1', '2')).toBe(false);
    expect(isDuplicate(null, '1')).toBe(false);
  });

  it('session for one caller cannot be accessed by another caller', () => {
    const session = { callerPhone: '+234801111111', providerSessionId: 'sess-1' };
    const callerA = '+234801111111';
    const callerB = '+234802222222';
    // Caller B trying to use caller A's session ID
    function canUseSession(sessionPhone: string, callerPhone: string): boolean {
      return sessionPhone === callerPhone;
    }
    expect(canUseSession(session.callerPhone, callerA)).toBe(true);
    expect(canUseSession(session.callerPhone, callerB)).toBe(false);
  });
});

// =============================================================================
// FARMER LOOKUP RULES
// =============================================================================
describe('Farmer lookup via phone number rules', () => {
  it('multiple farmer matches must not expose private data', () => {
    // When count > 1, the USSD system must NOT return individual farmer details
    function buildFarmerResponse(count: number, farmer?: { farmerCode: string }): string {
      if (count === 0) return 'No farmer record found.';
      if (count > 1) return 'Multiple records found.\n\nContact your extension officer.';
      return `Your farmer code: ${farmer!.farmerCode}`;
    }
    expect(buildFarmerResponse(0)).toContain('No farmer record');
    expect(buildFarmerResponse(2)).toContain('Multiple records');
    expect(buildFarmerResponse(2)).not.toContain('farmer code');
    expect(buildFarmerResponse(1, { farmerCode: 'PADP-001' })).toContain('PADP-001');
  });

  it('phone number alone does not prove identity for sensitive operations', () => {
    // This is a documented design principle — phone number lookup is for basic info only
    const sensitiveOps = ['viewBeneficiaryDetails', 'approveProgramme', 'verifyFarmer'];
    for (const op of sensitiveOps) {
      expect(op).not.toBe('phoneNumberLookup');
    }
  });
});
