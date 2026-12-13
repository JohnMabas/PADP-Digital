/**
 * Backend endpoint map.
 * Use only endpoints that exist in the current backend. Add new entries when
 * backend endpoints are verified for a feature phase.
 */
export const endpoints = {
  health: '/health',
  auth: {
    me: '/auth/me',
    logout: '/auth/logout',
    google: '/auth/google',
  },
} as const;
