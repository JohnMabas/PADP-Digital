/**
 * src/modules/auth/email.service.ts
 *
 * Email service for authentication-related emails.
 *
 * Architecture:
 *  - Defines a clean EmailAdapter interface.
 *  - Uses a DevEmailAdapter in development/test: logs the email to stdout instead of sending.
 *  - Uses a BrevoEmailAdapter in production when BREVO_API_KEY is configured.
 *  - Brevo integration is wired but guarded behind credential availability.
 *
 * Rules:
 *  - Never log plaintext verification or reset tokens.
 *  - Never claim an email was sent unless the provider confirmed it.
 *  - Email failures must NEVER break the calling workflow — log and continue.
 *  - In development, tokens are printed to the console so local testing works without Brevo.
 */

import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';

const emailLog = logger.child({ module: 'email.service' });

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

export interface SendEmailOptions {
  to: string;
  toName?: string;
  subject: string;
  htmlBody: string;
  textBody: string;
}

export interface EmailAdapter {
  send(options: SendEmailOptions): Promise<void>;
}

// ---------------------------------------------------------------------------
// Development adapter — logs to console, never calls an external API
// ---------------------------------------------------------------------------

class DevEmailAdapter implements EmailAdapter {
  async send(options: SendEmailOptions): Promise<void> {
    emailLog.info(
      {
        to: options.to,
        subject: options.subject,
        // In development it's safe to show the email body for testing
        body: options.textBody,
      },
      '[DEV] Email (not sent — no Brevo credentials configured)'
    );
    // Also print to stdout so developers see it clearly during local testing
    console.log('\n────────────────────────────────────────────────');
    console.log('[DEV EMAIL]');
    console.log(`  To     : ${options.to}`);
    console.log(`  Subject: ${options.subject}`);
    console.log(`  Body   :\n${options.textBody}`);
    console.log('────────────────────────────────────────────────\n');
  }
}

// ---------------------------------------------------------------------------
// Brevo adapter — used in production when credentials are present
// ---------------------------------------------------------------------------

class BrevoEmailAdapter implements EmailAdapter {
  private readonly apiKey: string;
  private readonly senderEmail: string;
  private readonly senderName: string;

  constructor(apiKey: string, senderEmail: string, senderName: string) {
    this.apiKey = apiKey;
    this.senderEmail = senderEmail;
    this.senderName = senderName;
  }

  async send(options: SendEmailOptions): Promise<void> {
    const payload = {
      sender: { name: this.senderName, email: this.senderEmail },
      to: [{ email: options.to, name: options.toName ?? options.to }],
      subject: options.subject,
      htmlContent: options.htmlBody,
      textContent: options.textBody,
    };

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': this.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Brevo API error ${response.status}: ${body}`);
    }

    emailLog.info({ to: options.to, subject: options.subject }, 'Email sent via Brevo');
  }
}

// ---------------------------------------------------------------------------
// Adapter selection
// ---------------------------------------------------------------------------

function createAdapter(): EmailAdapter {
  if (env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL && env.isProduction) {
    return new BrevoEmailAdapter(env.BREVO_API_KEY, env.BREVO_SENDER_EMAIL, env.BREVO_SENDER_NAME);
  }
  if (env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL && !env.isTest) {
    // Also use Brevo in development if credentials are set
    return new BrevoEmailAdapter(env.BREVO_API_KEY, env.BREVO_SENDER_EMAIL, env.BREVO_SENDER_NAME);
  }
  return new DevEmailAdapter();
}

const adapter = createAdapter();

// ---------------------------------------------------------------------------
// Public email functions
// ---------------------------------------------------------------------------

/**
 * Sends an email verification link.
 * The token is embedded in a link pointing at the frontend verification page.
 * Never log the token.
 */
export async function sendVerificationEmail(params: {
  to: string;
  fullName: string;
  verificationToken: string;
}): Promise<void> {
  const verifyUrl = `${env.FRONTEND_URL}/verify-email?token=${params.verificationToken}`;

  try {
    await adapter.send({
      to: params.to,
      toName: params.fullName,
      subject: 'Verify your PADP Digital account',
      htmlBody: `
        <p>Hello ${params.fullName},</p>
        <p>Please verify your PADP Digital account by clicking the link below:</p>
        <p><a href="${verifyUrl}">Verify my account</a></p>
        <p>This link expires in 24 hours.</p>
        <p>If you did not create this account, you can ignore this email.</p>
        <p>PADP Digital</p>
      `,
      textBody: [
        `Hello ${params.fullName},`,
        '',
        'Please verify your PADP Digital account by visiting:',
        verifyUrl,
        '',
        'This link expires in 24 hours.',
        'If you did not create this account, you can ignore this email.',
      ].join('\n'),
    });
  } catch (err) {
    // Email failure must not break registration — log and continue
    emailLog.error({ err, to: params.to }, 'Failed to send verification email');
  }
}

/**
 * Sends a password reset email.
 * Never log the plaintext reset token.
 */
export async function sendPasswordResetEmail(params: {
  to: string;
  fullName: string;
  resetToken: string;
}): Promise<void> {
  const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${params.resetToken}`;

  try {
    await adapter.send({
      to: params.to,
      toName: params.fullName,
      subject: 'Reset your PADP Digital password',
      htmlBody: `
        <p>Hello ${params.fullName},</p>
        <p>A password reset was requested for your PADP Digital account.</p>
        <p><a href="${resetUrl}">Reset my password</a></p>
        <p>This link expires in 1 hour. If you did not request this, you can ignore it.</p>
        <p>PADP Digital</p>
      `,
      textBody: [
        `Hello ${params.fullName},`,
        '',
        'A password reset was requested for your PADP Digital account.',
        'Visit this link to reset your password:',
        resetUrl,
        '',
        'This link expires in 1 hour.',
        'If you did not request this, you can safely ignore this email.',
      ].join('\n'),
    });
  } catch (err) {
    emailLog.error({ err, to: params.to }, 'Failed to send password reset email');
  }
}

/**
 * Sends an account security notification (new login from an unfamiliar device, etc.)
 */
export async function sendSecurityNotificationEmail(params: {
  to: string;
  fullName: string;
  event: string;
  ipAddress?: string;
}): Promise<void> {
  try {
    await adapter.send({
      to: params.to,
      toName: params.fullName,
      subject: 'PADP Digital security notification',
      htmlBody: `
        <p>Hello ${params.fullName},</p>
        <p>A security event occurred on your PADP Digital account: <strong>${params.event}</strong></p>
        ${params.ipAddress ? `<p>IP address: ${params.ipAddress}</p>` : ''}
        <p>If this was not you, please reset your password immediately.</p>
        <p>PADP Digital</p>
      `,
      textBody: [
        `Hello ${params.fullName},`,
        '',
        `Security event: ${params.event}`,
        params.ipAddress ? `IP address: ${params.ipAddress}` : '',
        '',
        'If this was not you, please reset your password immediately.',
      ]
        .filter(Boolean)
        .join('\n'),
    });
  } catch (err) {
    emailLog.error({ err, to: params.to }, 'Failed to send security notification email');
  }
}
