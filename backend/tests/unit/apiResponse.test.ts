/**
 * tests/unit/apiResponse.test.ts
 *
 * Unit tests for the standardised API response builders.
 */

import {
  success,
  created,
  paginated,
  badRequest,
  notFound,
  unauthorized,
  forbidden,
  internalError,
} from '../../src/common/responses/apiResponse';

describe('success()', () => {
  it('returns a success envelope with data and default message', () => {
    const result = success({ id: '1' });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ id: '1' });
    expect(result.message).toBe('Success.');
  });

  it('uses a custom message when provided', () => {
    const result = success({}, 'Farmer retrieved.');
    expect(result.message).toBe('Farmer retrieved.');
  });

  it('has no meta field', () => {
    const result = success({});
    expect(result.meta).toBeUndefined();
  });
});

describe('created()', () => {
  it('returns a success envelope with created message', () => {
    const result = created({ id: '1' });
    expect(result.success).toBe(true);
    expect(result.message).toBe('Created successfully.');
  });
});

describe('paginated()', () => {
  it('includes meta with pagination info', () => {
    const meta = { total: 100, page: 2, pageSize: 20, totalPages: 5 };
    const result = paginated([1, 2, 3], meta);
    expect(result.success).toBe(true);
    expect(result.meta).toEqual(meta);
  });
});

describe('badRequest()', () => {
  it('returns a failure envelope with BAD_REQUEST code', () => {
    const result = badRequest('Invalid input.');
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('BAD_REQUEST');
    expect(result.message).toBe('Invalid input.');
  });

  it('uses a custom code when provided', () => {
    const result = badRequest('Failed.', 'CUSTOM_CODE');
    expect(result.error.code).toBe('CUSTOM_CODE');
  });

  it('includes details when provided', () => {
    const details = [{ field: 'name', message: 'name is required' }];
    const result = badRequest('Validation failed.', 'VALIDATION_ERROR', details);
    expect(result.error.details).toEqual(details);
  });

  it('omits details when none provided', () => {
    const result = badRequest('Failed.');
    expect(result.error.details).toBeUndefined();
  });
});

describe('notFound()', () => {
  it('returns a failure envelope with NOT_FOUND code', () => {
    const result = notFound();
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('NOT_FOUND');
  });
});

describe('unauthorized()', () => {
  it('returns a failure envelope with UNAUTHORIZED code', () => {
    const result = unauthorized();
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('UNAUTHORIZED');
  });
});

describe('forbidden()', () => {
  it('returns a failure envelope with FORBIDDEN code', () => {
    const result = forbidden();
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('FORBIDDEN');
  });
});

describe('internalError()', () => {
  it('returns a failure envelope with INTERNAL_SERVER_ERROR code', () => {
    const result = internalError();
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('INTERNAL_SERVER_ERROR');
  });
});
