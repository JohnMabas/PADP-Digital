/**
 * src/modules/notifications/brevo.provider.ts
 *
 * Brevo (formerly Sendinblue) transactional email provider.
 *
 * Rules:
 *  - Uses Node.js built-in fetch (Node 18+). No axios or node-fetch.
 *  - In development without credentials, logs intended email without sending.
 *  - In production, fails loudly if Brevo is unavailable — does NOT silently pretend.
 *  - Classifies errors as permanent (don't retry) or temporary (retry).
 *  - Never logs the API key.
 *  - Returns a provider message ID on success for delivery tracking.
 */

import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';

const providerLog = logger.child({ module: 'brevo.provider' });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BrevoSendOptions {
  to: string;
  toName?: string | null;
  subject: string;
  htmlBody: string;
  textBody: string;
  tags?: string[];
}

export interface BrevoSendResult {
  accepted: boolean;
  messageId: string | null;
  permanent: boolean; // true = do not retry
  errorMessage: string | null;
  httpStatus: number | null;
}

// Brevo error codes that indicate permanent failure (do not retry)
const PERMANENT_HTTP_STATUSES = new Set([400, 401, 403, 422]);

// Brevo API error message patterns that indicate permanent failure
const PERMANENT_ERROR_PATTERNS = [
  'invalid email',
  'invalid_email',
  'sender not found',
  'blocked',
  'unsubscribed',
  'invalid parameter',
];

function isPermanentError(status: number, body: string): boolean {
  if (PERMANENT_HTTP_STATUSES.has(status)) return true;
  const lower = body.toLowerCase();
  return PERMANENT_ERROR_PATTERNS.some((p) => lower.includes(p));
}

// ---------------------------------------------------------------------------
// Dev adapter — logs without sending
// ---------------------------------------------------------------------------

function devSend(options: BrevoSendOptions): BrevoSendResult {
  providerLog.info(
    { to: options.to, subject: options.subject },
    '[DEV] Email not sent — Brevo credentials not configured'
  );
  console.log('\n════════════════════════════════════════════════');
  console.log('[DEV EMAIL — not sent]');
  console.log(`  To      : ${options.toName ? `${options.toName} <${options.to}>` : options.to}`);
  console.log(`  Subject : ${options.subject}`);
  console.log(`  Body    :\n${options.textBody.slice(0, 500)}${options.textBody.length > 500 ? '…' : ''}`);
  console.log('════════════════════════════════════════════════\n');
  return { accepted: true, messageId: null, permanent: false, errorMessage: null, httpStatus: null };
}

// ---------------------------------------------------------------------------
// Production Brevo send
// ---------------------------------------------------------------------------

async function brevoProdSend(options: BrevoSendOptions): Promise<BrevoSendResult> {
  const payload = {
    sender: {
      name: env.BREVO_SENDER_NAME || 'PADP Digital',
      email: env.BREVO_SENDER_EMAIL,
    },
    to: [{ email: options.to, name: options.toName ?? options.to }],
    ...(env.BREVO_REPLY_TO_EMAIL ? { replyTo: { email: env.BREVO_REPLY_TO_EMAIL } } : {}),
    subject: options.subject,
    htmlContent: options.htmlBody,
    textContent: options.textBody,
    ...(options.tags && options.tags.length > 0 ? { tags: options.tags } : {}),
  };

  let httpStatus: number | null = null;
  try {
    const response = await fetch(`${env.BREVO_API_BASE_URL}/smtp/email`, {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000), // 15 second timeout
    });

    httpStatus = response.status;
    const bodyText = await response.text();

    if (response.ok) {
      let messageId: string | null = null;
      try {
        const json = JSON.parse(bodyText) as { messageId?: string };
        messageId = json.messageId ?? null;
      } catch {
        // Ignore parse errors — messageId is optional
      }
      providerLog.info({ to: options.to, subject: options.subject, messageId }, 'Brevo accepted email');
      return { accepted: true, messageId, permanent: false, errorMessage: null, httpStatus };
    }

    const permanent = isPermanentError(httpStatus, bodyText);
    const errorMessage = `Brevo API ${httpStatus}: ${bodyText.slice(0, 300)}`;
    providerLog.warn({ to: options.to, httpStatus, permanent, error: errorMessage }, 'Brevo rejected email');
    return { accepted: false, messageId: null, permanent, errorMessage, httpStatus };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    // Network errors / timeouts are always temporary
    providerLog.error({ to: options.to, err: errorMessage }, 'Brevo network error');
    return { accepted: false, messageId: null, permanent: false, errorMessage, httpStatus };
  }
}

// ---------------------------------------------------------------------------
// Public function — always call this
// ---------------------------------------------------------------------------

export async function sendViaBrevo(options: BrevoSendOptions): Promise<BrevoSendResult> {
  // Validate recipient email minimally
  if (!options.to || !options.to.includes('@')) {
    return {
      accepted: false,
      messageId: null,
      permanent: true,
      errorMessage: `Invalid recipient email address: ${options.to}`,
      httpStatus: null,
    };
  }

  // Use dev mode when credentials are absent
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) {
    return devSend(options);
  }

  return brevoProdSend(options);
}
