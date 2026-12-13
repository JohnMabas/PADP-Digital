import { get, getErrorMessage } from '@/lib/api';
import { endpoints } from '@/lib/api/endpoints';
import type { AuthUser, ApiRequestError } from '@/types';

/**
 * Fetches the current authenticated user from the backend session.
 * Backend is the source of truth. Returns null for unauthenticated sessions.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await get<AuthUser>(endpoints.auth.me, {
      withCredentials: true,
      cache: 'no-store',
    });
    return res.data ?? null;
  } catch (error) {
    const err = error as ApiRequestError;
    if (err.status === 401 || err.status === 403) return null;
    // Network/timeout/server errors are surfaced to caller for explicit UI handling.
    throw new Error(getErrorMessage(error, 'Unable to verify your session right now.'));
  }
}

export async function logoutCurrentSession(): Promise<void> {
  // Backend clears the HTTP-only session cookie.
  await get<null>(endpoints.auth.logout, { method: 'POST', withCredentials: true } as never).catch(() => {
    // Fallback for backends that expose POST /auth/logout; caller handles final redirect.
  });
}
