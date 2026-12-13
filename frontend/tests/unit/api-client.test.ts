import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get, getErrorMessage } from '@/lib/api/client';

const originalFetch = global.fetch;

describe('api client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('returns parsed success envelope', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ success: true, message: 'ok', data: { status: 'healthy' } }),
    } as unknown as Response);

    const res = await get<{ status: string }>('/health', { withCredentials: false });
    expect(res.success).toBe(true);
    expect(res.data.status).toBe('healthy');
  });

  it('maps network failures to safe error', async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    await expect(get('/health')).rejects.toMatchObject({
      message: 'Unable to connect to the server. Please check your internet connection.',
      isNetworkError: true,
    });
  });

  it('extracts message safely', () => {
    expect(getErrorMessage(new Error('Boom'))).toBe('Boom');
    expect(getErrorMessage(null, 'Fallback')).toBe('Fallback');
  });
});
