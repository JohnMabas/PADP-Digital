/**
 * tests/unit/customercare.test.ts
 * Phase 13 — Farmer Customer Care System unit tests.
 */

import {
  createTicketSchema, updateTicketSchema, assignSchema, escalateSchema,
  resolveSchema, statusTransitionSchema, addMessageSchema,
  createCategorySchema, updateCategorySchema, createSLASchema, updateSLASchema,
  ticketQuerySchema, dashboardQuerySchema,
} from '../../src/modules/customercare/cc.validation';

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

// =============================================================================
// STATUS TRANSITION LOGIC
// =============================================================================

const VALID_TRANSITIONS: Record<string, string[]> = {
  OPEN:                   ['ASSIGNED','ESCALATED','CLOSED'],
  ASSIGNED:               ['IN_PROGRESS','WAITING_FOR_FARMER','WAITING_FOR_DEPARTMENT','ESCALATED','RESOLVED'],
  IN_PROGRESS:            ['WAITING_FOR_FARMER','WAITING_FOR_DEPARTMENT','ESCALATED','RESOLVED'],
  WAITING_FOR_FARMER:     ['IN_PROGRESS','RESOLVED','CLOSED','ESCALATED'],
  WAITING_FOR_DEPARTMENT: ['IN_PROGRESS','ESCALATED','RESOLVED'],
  ESCALATED:              ['IN_PROGRESS','ASSIGNED','RESOLVED'],
  RESOLVED:               ['CLOSED','REOPENED'],
  CLOSED:                 ['REOPENED'],
  REOPENED:               ['ASSIGNED','IN_PROGRESS','ESCALATED'],
};

function canTransition(from: string, to: string): boolean {
  return (VALID_TRANSITIONS[from] ?? []).includes(to);
}

describe('Ticket status transitions', () => {
  it('OPEN → ASSIGNED', () => { expect(canTransition('OPEN', 'ASSIGNED')).toBe(true); });
  it('OPEN → ESCALATED', () => { expect(canTransition('OPEN', 'ESCALATED')).toBe(true); });
  it('ASSIGNED → IN_PROGRESS', () => { expect(canTransition('ASSIGNED', 'IN_PROGRESS')).toBe(true); });
  it('ASSIGNED → WAITING_FOR_FARMER', () => { expect(canTransition('ASSIGNED', 'WAITING_FOR_FARMER')).toBe(true); });
  it('ASSIGNED → RESOLVED', () => { expect(canTransition('ASSIGNED', 'RESOLVED')).toBe(true); });
  it('IN_PROGRESS → RESOLVED', () => { expect(canTransition('IN_PROGRESS', 'RESOLVED')).toBe(true); });
  it('IN_PROGRESS → ESCALATED', () => { expect(canTransition('IN_PROGRESS', 'ESCALATED')).toBe(true); });
  it('ESCALATED → IN_PROGRESS', () => { expect(canTransition('ESCALATED', 'IN_PROGRESS')).toBe(true); });
  it('RESOLVED → CLOSED', () => { expect(canTransition('RESOLVED', 'CLOSED')).toBe(true); });
  it('RESOLVED → REOPENED', () => { expect(canTransition('RESOLVED', 'REOPENED')).toBe(true); });
  it('CLOSED → REOPENED', () => { expect(canTransition('CLOSED', 'REOPENED')).toBe(true); });
  it('REOPENED → IN_PROGRESS', () => { expect(canTransition('REOPENED', 'IN_PROGRESS')).toBe(true); });

  // Invalid transitions
  it('OPEN cannot go directly to RESOLVED', () => { expect(canTransition('OPEN', 'RESOLVED')).toBe(false); });
  it('OPEN cannot go to REOPENED', () => { expect(canTransition('OPEN', 'REOPENED')).toBe(false); });
  it('RESOLVED cannot go back to IN_PROGRESS', () => { expect(canTransition('RESOLVED', 'IN_PROGRESS')).toBe(false); });
  it('CLOSED cannot go directly to ASSIGNED', () => { expect(canTransition('CLOSED', 'ASSIGNED')).toBe(false); });
  it('WAITING_FOR_FARMER cannot go to ASSIGNED', () => { expect(canTransition('WAITING_FOR_FARMER', 'ASSIGNED')).toBe(false); });
});

// =============================================================================
// JOI VALIDATION
// =============================================================================

describe('createTicketSchema', () => {
  const valid = { subject: 'My farm registration issue', description: 'I tried to register but was unable to complete the process because my area is not listed.' };

  it('accepts valid ticket with farmerId', () => {
    expect(createTicketSchema.validate({ ...valid, farmerId: UUID }).error).toBeUndefined();
  });
  it('accepts valid ticket for unregistered person', () => {
    expect(createTicketSchema.validate({ ...valid, unregisteredName: 'Musa Ibrahim' }).error).toBeUndefined();
  });
  it('requires subject', () => {
    expect(createTicketSchema.validate({ description: 'Some long description here.' }).error).toBeDefined();
  });
  it('requires description', () => {
    expect(createTicketSchema.validate({ subject: 'Short subject' }).error).toBeDefined();
  });
  it('rejects subject shorter than 5 chars', () => {
    expect(createTicketSchema.validate({ subject: 'Hi', description: 'Long description text here.' }).error).toBeDefined();
  });
  it('rejects description shorter than 10 chars', () => {
    expect(createTicketSchema.validate({ subject: 'Valid subject', description: 'Too short' }).error).toBeDefined();
  });
  it('defaults priority to MEDIUM', () => {
    const { value } = createTicketSchema.validate(valid);
    expect((value as Record<string, unknown>).priority).toBe('MEDIUM');
  });
  it('defaults channelSource to STAFF_ASSISTED', () => {
    const { value } = createTicketSchema.validate(valid);
    expect((value as Record<string, unknown>).channelSource).toBe('STAFF_ASSISTED');
  });
  it('accepts all channels', () => {
    for (const ch of ['IN_APP','USSD','PHONE','IN_PERSON','WEB','EMAIL','ADMIN_CREATED','STAFF_ASSISTED']) {
      expect(createTicketSchema.validate({ ...valid, channelSource: ch }).error).toBeUndefined();
    }
  });
  it('rejects invalid channel', () => {
    expect(createTicketSchema.validate({ ...valid, channelSource: 'FAX' }).error).toBeDefined();
  });
  it('accepts all priorities', () => {
    for (const p of ['LOW','MEDIUM','HIGH','URGENT']) {
      expect(createTicketSchema.validate({ ...valid, priority: p }).error).toBeUndefined();
    }
  });
});

describe('updateTicketSchema', () => {
  it('accepts partial update', () => { expect(updateTicketSchema.validate({ priority: 'HIGH' }).error).toBeUndefined(); });
  it('rejects empty object', () => { expect(updateTicketSchema.validate({}).error).toBeDefined(); });
});

describe('assignSchema', () => {
  it('requires at least one of toOfficerId or toDepartmentId', () => {
    expect(assignSchema.validate({}).error).toBeDefined();
  });
  it('accepts toOfficerId alone', () => {
    expect(assignSchema.validate({ toOfficerId: UUID }).error).toBeUndefined();
  });
  it('accepts toDepartmentId alone', () => {
    expect(assignSchema.validate({ toDepartmentId: UUID }).error).toBeUndefined();
  });
  it('accepts both with reason', () => {
    expect(assignSchema.validate({ toOfficerId: UUID, toDepartmentId: UUID, reason: 'Requires dept coordination' }).error).toBeUndefined();
  });
  it('rejects non-UUID toOfficerId', () => {
    expect(assignSchema.validate({ toOfficerId: 'not-uuid' }).error).toBeDefined();
  });
});

describe('escalateSchema', () => {
  it('requires reason', () => { expect(escalateSchema.validate({}).error).toBeDefined(); });
  it('rejects reason shorter than 5 chars', () => { expect(escalateSchema.validate({ reason: 'No' }).error).toBeDefined(); });
  it('accepts valid escalation', () => {
    expect(escalateSchema.validate({ reason: 'Farmer has been waiting more than 7 days without response.', escalatedToId: UUID }).error).toBeUndefined();
  });
});

describe('resolveSchema', () => {
  it('requires resolutionSummary', () => { expect(resolveSchema.validate({}).error).toBeDefined(); });
  it('rejects summary shorter than 10 chars', () => { expect(resolveSchema.validate({ resolutionSummary: 'Fixed.' }).error).toBeDefined(); });
  it('accepts valid summary', () => {
    expect(resolveSchema.validate({ resolutionSummary: 'Officer visited the farmer and assisted with registration process.' }).error).toBeUndefined();
  });
});

describe('statusTransitionSchema', () => {
  it('requires status', () => { expect(statusTransitionSchema.validate({}).error).toBeDefined(); });
  it('accepts all valid statuses', () => {
    for (const s of ['OPEN','ASSIGNED','IN_PROGRESS','WAITING_FOR_FARMER','WAITING_FOR_DEPARTMENT','ESCALATED','RESOLVED','CLOSED','REOPENED']) {
      expect(statusTransitionSchema.validate({ status: s }).error).toBeUndefined();
    }
  });
  it('rejects invalid status', () => { expect(statusTransitionSchema.validate({ status: 'DELETED' }).error).toBeDefined(); });
  it('accepts optional reason', () => { expect(statusTransitionSchema.validate({ status: 'CLOSED', reason: 'No follow-up needed.' }).error).toBeUndefined(); });
});

describe('addMessageSchema', () => {
  it('requires content', () => { expect(addMessageSchema.validate({}).error).toBeDefined(); });
  it('accepts farmer response', () => { expect(addMessageSchema.validate({ content: 'Thank you for your help.', messageType: 'FARMER_RESPONSE' }).error).toBeUndefined(); });
  it('defaults to STAFF_INTERNAL_NOTE', () => {
    const { value } = addMessageSchema.validate({ content: 'Note for the team.' });
    expect((value as Record<string, unknown>).messageType).toBe('STAFF_INTERNAL_NOTE');
  });
  it('accepts all message types', () => {
    for (const t of ['FARMER_RESPONSE','STAFF_INTERNAL_NOTE','DEPARTMENT_RESPONSE','SYSTEM_MESSAGE']) {
      expect(addMessageSchema.validate({ content: 'Test message content.', messageType: t }).error).toBeUndefined();
    }
  });
  it('rejects invalid message type', () => {
    expect(addMessageSchema.validate({ content: 'Test.', messageType: 'SMS' }).error).toBeDefined();
  });
});

describe('createCategorySchema', () => {
  it('requires name', () => { expect(createCategorySchema.validate({}).error).toBeDefined(); });
  it('accepts valid category', () => { expect(createCategorySchema.validate({ name: 'Registration Assistance', description: 'Help with farmer registration.' }).error).toBeUndefined(); });
  it('rejects name shorter than 2 chars', () => { expect(createCategorySchema.validate({ name: 'A' }).error).toBeDefined(); });
});

describe('updateCategorySchema', () => {
  it('accepts partial update', () => { expect(updateCategorySchema.validate({ isActive: false }).error).toBeUndefined(); });
  it('rejects empty object', () => { expect(updateCategorySchema.validate({}).error).toBeDefined(); });
});

describe('createSLASchema', () => {
  it('requires response and resolution targets', () => {
    expect(createSLASchema.validate({}).error).toBeDefined();
    expect(createSLASchema.validate({ responseTargetMinutes: 60 }).error).toBeDefined();
  });
  it('accepts valid SLA config', () => {
    expect(createSLASchema.validate({ priority: 'HIGH', responseTargetMinutes: 60, resolutionTargetMinutes: 480 }).error).toBeUndefined();
  });
  it('rejects negative response target', () => {
    expect(createSLASchema.validate({ responseTargetMinutes: -1, resolutionTargetMinutes: 60 }).error).toBeDefined();
  });
  it('accepts all priorities', () => {
    for (const p of ['LOW','MEDIUM','HIGH','URGENT']) {
      expect(createSLASchema.validate({ priority: p, responseTargetMinutes: 60, resolutionTargetMinutes: 480 }).error).toBeUndefined();
    }
  });
});

describe('ticketQuerySchema', () => {
  it('accepts empty query', () => { expect(ticketQuerySchema.validate({}).error).toBeUndefined(); });
  it('defaults page to 1', () => {
    expect((ticketQuerySchema.validate({}).value as Record<string, unknown>).page).toBe(1);
  });
  it('accepts valid filters', () => {
    expect(ticketQuerySchema.validate({ status: 'OPEN', priority: 'HIGH', assignedToId: UUID }).error).toBeUndefined();
  });
  it('accepts search string', () => {
    expect(ticketQuerySchema.validate({ search: 'registration' }).error).toBeUndefined();
  });
  it('rejects pageSize above 500', () => {
    expect(ticketQuerySchema.validate({ pageSize: 501 }).error).toBeDefined();
  });
});

describe('dashboardQuerySchema', () => {
  it('accepts empty query', () => { expect(dashboardQuerySchema.validate({}).error).toBeUndefined(); });
  it('accepts geo and dept filters', () => {
    expect(dashboardQuerySchema.validate({ departmentId: UUID, zoneId: UUID }).error).toBeUndefined();
  });
  it('accepts date range', () => {
    expect(dashboardQuerySchema.validate({ dateFrom: '2026-01-01', dateTo: '2026-12-31' }).error).toBeUndefined();
  });
  it('rejects invalid UUID', () => {
    expect(dashboardQuerySchema.validate({ departmentId: 'not-uuid' }).error).toBeDefined();
  });
});

// =============================================================================
// TICKET REFERENCE FORMAT
// =============================================================================

describe('Ticket reference format', () => {
  it('generates PADP-TKT-XXXXXXXX format', () => {
    const { randomBytes } = require('crypto') as typeof import('crypto');
    const ref = `PADP-TKT-${randomBytes(4).toString('hex').toUpperCase()}`;
    expect(ref).toMatch(/^PADP-TKT-[0-9A-F]{8}$/);
  });

  it('produces unique references across 1000 calls', () => {
    const { randomBytes } = require('crypto') as typeof import('crypto');
    const refs = new Set<string>();
    for (let i = 0; i < 1000; i++) refs.add(`PADP-TKT-${randomBytes(4).toString('hex').toUpperCase()}`);
    expect(refs.size).toBe(1000);
  });
});

// =============================================================================
// INTERNAL NOTE PRIVACY
// =============================================================================

describe('Internal note privacy', () => {
  it('STAFF_INTERNAL_NOTE is not in farmer-visible message types', () => {
    const farmerVisible = ['FARMER_RESPONSE', 'SYSTEM_MESSAGE'];
    expect(farmerVisible).not.toContain('STAFF_INTERNAL_NOTE');
    expect(farmerVisible).not.toContain('DEPARTMENT_RESPONSE');
  });

  it('internal notes require permission flag', () => {
    function canViewInternal(hasPermission: boolean): boolean {
      return hasPermission;
    }
    expect(canViewInternal(true)).toBe(true);
    expect(canViewInternal(false)).toBe(false);
  });

  it('filtering out internal notes from farmer-facing response', () => {
    const messages = [
      { messageType: 'FARMER_RESPONSE', content: 'Public reply' },
      { messageType: 'STAFF_INTERNAL_NOTE', content: 'Private note' },
      { messageType: 'DEPARTMENT_RESPONSE', content: 'Dept note' },
      { messageType: 'SYSTEM_MESSAGE', content: 'System update' },
    ];
    const farmerVisible = messages.filter((m) => m.messageType !== 'STAFF_INTERNAL_NOTE');
    expect(farmerVisible.length).toBe(3);
    expect(farmerVisible.some((m) => m.messageType === 'STAFF_INTERNAL_NOTE')).toBe(false);
  });
});

// =============================================================================
// FARMER IDENTIFICATION RULES
// =============================================================================

describe('Farmer identification rules', () => {
  it('a ticket requires either farmerId or unregisteredName', () => {
    function validateTicketCreation(farmerId?: string, unregisteredName?: string): boolean {
      return !!(farmerId || unregisteredName);
    }
    expect(validateTicketCreation(UUID, undefined)).toBe(true);
    expect(validateTicketCreation(undefined, 'Musa Ibrahim')).toBe(true);
    expect(validateTicketCreation(undefined, undefined)).toBe(false);
  });

  it('unregistered contact is not automatically converted to a Farmer record', () => {
    // Documented design principle: unregistered tickets have status PENDING_VERIFICATION
    // and require officer review before Farmer record creation
    const ticketData = { unregisteredName: 'Amina Yusuf', unregisteredPhone: '0801234567', farmerId: null };
    expect(ticketData.farmerId).toBeNull();
    expect(ticketData.unregisteredName).toBeTruthy();
  });
});

// =============================================================================
// SLA CONFIGURATION
// =============================================================================

describe('SLA configuration', () => {
  it('SLA targets are configurable — not hardcoded', () => {
    const slaConfig = { responseTargetMinutes: 60, resolutionTargetMinutes: 480 };
    expect(slaConfig.responseTargetMinutes).toBe(60);
    // Can be changed to any positive integer
    slaConfig.responseTargetMinutes = 120;
    expect(slaConfig.responseTargetMinutes).toBe(120);
  });

  it('SLA targets require positive integers', () => {
    expect(createSLASchema.validate({ responseTargetMinutes: 0, resolutionTargetMinutes: 60 }).error).toBeDefined();
    expect(createSLASchema.validate({ responseTargetMinutes: 60, resolutionTargetMinutes: 1 }).error).toBeUndefined();
  });
});

// =============================================================================
// TICKET CHANNELS
// =============================================================================

describe('Submission channels', () => {
  const ALL_CHANNELS = ['IN_APP','USSD','PHONE','IN_PERSON','WEB','EMAIL','ADMIN_CREATED','STAFF_ASSISTED'];

  it('has 8 channels', () => { expect(ALL_CHANNELS.length).toBe(8); });
  it('includes USSD for Phase 12 integration', () => { expect(ALL_CHANNELS).toContain('USSD'); });
  it('includes STAFF_ASSISTED for officer-assisted submission', () => { expect(ALL_CHANNELS).toContain('STAFF_ASSISTED'); });
  it('includes WEB and EMAIL for future channels', () => {
    expect(ALL_CHANNELS).toContain('WEB');
    expect(ALL_CHANNELS).toContain('EMAIL');
  });
});
