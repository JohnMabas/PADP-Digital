/**
 * src/config/env.ts
 *
 * Validates and exports all environment variables used by the application.
 * This module must be imported before any other module that uses env vars.
 * The application will exit with a clear error if required variables are missing.
 *
 * Rules (from skills.md §40):
 *  - Load .env via dotenv in non-production environments.
 *  - Validate required variables at startup; fail fast with a clear message.
 *  - Never expose secrets through API responses or logs.
 *  - Future-phase variables (OAuth, Cloudinary, Brevo, Gemini) are optional here
 *    so the app starts without them. Each integration validates its own secrets
 *    when it is initialised.
 */

import { config } from 'dotenv';

// Load .env file in non-production environments
if (process.env.NODE_ENV !== 'production') {
  config();
}

// ---------------------------------------------------------------------------
// Helper: fail fast if a required variable is missing or empty
// ---------------------------------------------------------------------------

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === '') {
    console.error(`[PADP Digital] FATAL: Required environment variable "${key}" is missing or empty.`);
    console.error(`[PADP Digital] Copy .env.example to .env and fill in all required values.`);
    process.exit(1);
  }
  return value.trim();
}

function optionalEnv(key: string, defaultValue = ''): string {
  return (process.env[key] ?? defaultValue).trim();
}

function optionalBoolEnv(key: string, defaultValue = false): boolean {
  const val = process.env[key];
  if (val === undefined || val === '') return defaultValue;
  return val.toLowerCase() === 'true';
}

function optionalIntEnv(key: string, defaultValue: number): number {
  const val = process.env[key];
  if (!val || val.trim() === '') return defaultValue;
  const parsed = parseInt(val.trim(), 10);
  if (isNaN(parsed)) {
    console.error(`[PADP Digital] WARNING: Environment variable "${key}" is not a valid integer. Using default: ${defaultValue}`);
    return defaultValue;
  }
  return parsed;
}

// ---------------------------------------------------------------------------
// Validated environment configuration
// ---------------------------------------------------------------------------

export const env = {
  // -------------------------------------------------------------------------
  // Application
  // -------------------------------------------------------------------------
  NODE_ENV: (process.env.NODE_ENV ?? 'development') as 'development' | 'production' | 'test',
  PORT: optionalIntEnv('PORT', 3001),
  API_PREFIX: optionalEnv('API_PREFIX', '/api/v1'),
  APP_URL: optionalEnv('APP_URL', 'http://localhost:3001'),
  FRONTEND_URL: optionalEnv('FRONTEND_URL', 'http://localhost:3000'),

  // -------------------------------------------------------------------------
  // Database — required at startup
  // -------------------------------------------------------------------------
  DATABASE_URL: requireEnv('DATABASE_URL'),

  // -------------------------------------------------------------------------
  // Session — required from Phase 3 onwards
  // Generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  // -------------------------------------------------------------------------
  SESSION_SECRET: requireEnv('SESSION_SECRET'),
  SESSION_COOKIE_NAME: optionalEnv('SESSION_COOKIE_NAME', 'padp_session'),
  /** Session TTL in milliseconds. Default: 86400000 (24 hours) */
  SESSION_TTL: optionalEnv('SESSION_TTL', '86400000'),
  COOKIE_DOMAIN: optionalEnv('COOKIE_DOMAIN', ''),

  // -------------------------------------------------------------------------
  // Google OAuth — optional in Phase 1
  // -------------------------------------------------------------------------
  GOOGLE_CLIENT_ID: optionalEnv('GOOGLE_CLIENT_ID'),
  GOOGLE_CLIENT_SECRET: optionalEnv('GOOGLE_CLIENT_SECRET'),
  GOOGLE_CALLBACK_URL: optionalEnv('GOOGLE_CALLBACK_URL'),

  // -------------------------------------------------------------------------
  // Cloudinary — optional until Phase 10
  // -------------------------------------------------------------------------
  CLOUDINARY_CLOUD_NAME:    optionalEnv('CLOUDINARY_CLOUD_NAME'),
  CLOUDINARY_API_KEY:       optionalEnv('CLOUDINARY_API_KEY'),
  CLOUDINARY_API_SECRET:    optionalEnv('CLOUDINARY_API_SECRET'),
  CLOUDINARY_FOLDER:        optionalEnv('CLOUDINARY_FOLDER', 'padp-digital'),
  CLOUDINARY_MAX_FILE_SIZE_MB: optionalIntEnv('CLOUDINARY_MAX_FILE_SIZE_MB', 5),

  // -------------------------------------------------------------------------
  // Brevo email — optional until Phase 5
  // -------------------------------------------------------------------------
  BREVO_API_KEY: optionalEnv('BREVO_API_KEY'),
  BREVO_SENDER_EMAIL: optionalEnv('BREVO_SENDER_EMAIL'),
  BREVO_SENDER_NAME: optionalEnv('BREVO_SENDER_NAME', 'PADP Digital'),
  BREVO_REPLY_TO_EMAIL: optionalEnv('BREVO_REPLY_TO_EMAIL'),
  BREVO_API_BASE_URL: optionalEnv('BREVO_API_BASE_URL', 'https://api.brevo.com/v3'),

  // -------------------------------------------------------------------------
  // Phase 8 — Email delivery worker and retry configuration
  // -------------------------------------------------------------------------
  EMAIL_MAX_RETRIES: optionalIntEnv('EMAIL_MAX_RETRIES', 3),
  EMAIL_RETRY_BASE_DELAY_MS: optionalIntEnv('EMAIL_RETRY_BASE_DELAY_MS', 60000),
  EMAIL_RETRY_MAX_DELAY_MS: optionalIntEnv('EMAIL_RETRY_MAX_DELAY_MS', 3600000),
  EMAIL_WORKER_INTERVAL_MS: optionalIntEnv('EMAIL_WORKER_INTERVAL_MS', 30000),
  EMAIL_WORKER_BATCH_SIZE: optionalIntEnv('EMAIL_WORKER_BATCH_SIZE', 20),
  EMAIL_WORKER_ENABLED: optionalBoolEnv('EMAIL_WORKER_ENABLED', false),
  BREVO_WEBHOOK_SECRET: optionalEnv('BREVO_WEBHOOK_SECRET'),

  // -------------------------------------------------------------------------
  // Google Gemini AI — optional until Phase 8
  // -------------------------------------------------------------------------
  // Phase 11 — Google Gemini AI
  GEMINI_API_KEY:              optionalEnv('GEMINI_API_KEY'),
  GEMINI_MODEL:                optionalEnv('GEMINI_MODEL', 'gemini-1.5-flash'),
  GEMINI_MAX_OUTPUT_TOKENS:    optionalIntEnv('GEMINI_MAX_OUTPUT_TOKENS', 2048),
  GEMINI_TEMPERATURE:          optionalEnv('GEMINI_TEMPERATURE', '0.4'),
  GEMINI_REQUEST_TIMEOUT_MS:   optionalIntEnv('GEMINI_REQUEST_TIMEOUT_MS', 30000),
  GEMINI_DAILY_USAGE_LIMIT:    optionalIntEnv('GEMINI_DAILY_USAGE_LIMIT', 100),
  GEMINI_ENABLED:              optionalBoolEnv('GEMINI_ENABLED', false),

  // -------------------------------------------------------------------------
  // Feature flags
  // -------------------------------------------------------------------------
  // Phase 12 — USSD Integration
  USSD_ENABLED:                 optionalBoolEnv('USSD_ENABLED', false),
  ENABLE_USSD:                  optionalBoolEnv('ENABLE_USSD', false), // legacy alias
  USSD_PROVIDER:                optionalEnv('USSD_PROVIDER', ''),
  USSD_SERVICE_CODE:            optionalEnv('USSD_SERVICE_CODE', ''),
  USSD_CALLBACK_SECRET:         optionalEnv('USSD_CALLBACK_SECRET', ''),
  USSD_CALLBACK_URL:            optionalEnv('USSD_CALLBACK_URL', ''),
  USSD_SESSION_TIMEOUT_SECONDS: optionalIntEnv('USSD_SESSION_TIMEOUT_SECONDS', 180),
  USSD_MAX_REQUESTS_PER_SESSION:optionalIntEnv('USSD_MAX_REQUESTS_PER_SESSION', 15),
  USSD_MAX_INPUT_LENGTH:        optionalIntEnv('USSD_MAX_INPUT_LENGTH', 160),
  // Africa's Talking — most common Nigerian USSD provider (placeholder)
  AT_API_KEY:                   optionalEnv('AT_API_KEY', ''),
  AT_USERNAME:                  optionalEnv('AT_USERNAME', ''),
  AT_SANDBOX:                   optionalBoolEnv('AT_SANDBOX', true),
  ENABLE_AI_SEARCH: optionalBoolEnv('ENABLE_AI_SEARCH', false),

  // -------------------------------------------------------------------------
  // Derived / computed helpers
  // -------------------------------------------------------------------------
  get isProduction(): boolean {
    return this.NODE_ENV === 'production';
  },
  get isDevelopment(): boolean {
    return this.NODE_ENV === 'development';
  },
  get isTest(): boolean {
    return this.NODE_ENV === 'test';
  },
} as const;

// Type export for use in other modules
export type Env = typeof env;
