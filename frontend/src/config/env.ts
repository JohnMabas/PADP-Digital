/**
 * Frontend runtime config. Only NEXT_PUBLIC_* values may be read here.
 * Never place secrets in frontend environment variables.
 */
export const env = {
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1').replace(/\/$/, ''),
  appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? 'PADP Digital',
} as const;
