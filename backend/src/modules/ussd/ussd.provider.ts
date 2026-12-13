/**
 * src/modules/ussd/ussd.provider.ts
 *
 * Provider-independent USSD abstraction — Phase 12.
 *
 * Rules:
 *  - Core USSD logic never imports a specific provider.
 *  - Each provider implements USSDProviderInterface.
 *  - The factory returns the configured provider, or the stub when disabled.
 *  - Provider secrets are never logged.
 *
 * To add a new provider:
 *  1. Implement USSDProviderInterface.
 *  2. Register it in USSDProviderFactory.
 *  3. Set USSD_PROVIDER=<name> in environment.
 */

import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import { timingSafeEqual } from 'crypto';

const providerLog = logger.child({ module: 'ussd.provider' });

// ---------------------------------------------------------------------------
// Core types — provider-independent
// ---------------------------------------------------------------------------

export interface USSDInboundRequest {
  /** Provider's session ID */
  sessionId:   string;
  /** Caller MSISDN */
  phoneNumber: string;
  /** Text input from the user (may be empty on first request) */
  text:        string;
  /** Service/short code (e.g. *384*XXX#) */
  serviceCode: string;
  /** Raw provider-specific metadata */
  raw?:        Record<string, unknown>;
}

export interface USSDOutboundResponse {
  /** Text to display to the user */
  text: string;
  /** true = session continues; false = session ends */
  continueSession: boolean;
}

export interface USSDProviderInterface {
  readonly name: string;
  /** Parse a raw HTTP request body into USSDInboundRequest */
  parseRequest(body: Record<string, unknown>, headers: Record<string, string>): USSDInboundRequest;
  /** Verify callback authenticity */
  verifyCallback(body: Record<string, unknown>, headers: Record<string, string>): boolean;
  /** Format response for the provider */
  formatResponse(response: USSDOutboundResponse): string;
  /** HTTP Content-Type for the formatted response */
  responseContentType(): string;
}

// ---------------------------------------------------------------------------
// Generic stub provider — used when USSD_ENABLED=false or no provider set
// ---------------------------------------------------------------------------

class StubProvider implements USSDProviderInterface {
  readonly name = 'stub';

  parseRequest(body: Record<string, unknown>): USSDInboundRequest {
    return {
      sessionId:   String(body['sessionId'] ?? body['session_id'] ?? 'stub-session'),
      phoneNumber: String(body['phoneNumber'] ?? body['phone_number'] ?? '+0000000000'),
      text:        String(body['text'] ?? ''),
      serviceCode: String(body['serviceCode'] ?? body['service_code'] ?? '*000#'),
      raw:         body,
    };
  }

  verifyCallback(): boolean {
    providerLog.warn('USSD stub provider: callback verification not implemented');
    return env.USSD_ENABLED ? false : true; // allow in test/dev when disabled
  }

  formatResponse(response: USSDOutboundResponse): string {
    return response.continueSession ? `CON ${response.text}` : `END ${response.text}`;
  }

  responseContentType(): string { return 'text/plain'; }
}

// ---------------------------------------------------------------------------
// Africa's Talking adapter skeleton
// [PROVIDER CONFIGURATION REQUIRED] — set AT_API_KEY and AT_USERNAME
//
// Africa's Talking USSD format:
//  Request body (form-encoded): sessionId, phoneNumber, networkCode, serviceCode, text
//  Callback authentication: basic HMAC or IP whitelist (plan-dependent)
//  Response format: plain text prefixed with "CON " (continue) or "END " (terminate)
// ---------------------------------------------------------------------------

class AfricasTalkingProvider implements USSDProviderInterface {
  readonly name = 'africas_talking';

  parseRequest(body: Record<string, unknown>): USSDInboundRequest {
    return {
      sessionId:   String(body['sessionId'] ?? ''),
      phoneNumber: String(body['phoneNumber'] ?? ''),
      text:        String(body['text'] ?? ''),
      serviceCode: String(body['serviceCode'] ?? ''),
      raw:         body,
    };
  }

  verifyCallback(_body: Record<string, unknown>, headers: Record<string, string>): boolean {
    const secret = env.USSD_CALLBACK_SECRET;
    if (!secret) {
      providerLog.warn('USSD_CALLBACK_SECRET not set — callback authentication bypassed. Set in production.');
      return !env.isProduction;
    }
    // Africa's Talking supports IP-based restriction or HMAC on some plans.
    // Simple shared-secret check via header:
    const providedSecret = headers['x-at-callback-secret'] ?? headers['x-callback-secret'];
    if (!providedSecret) return false;
    try {
      const a = Buffer.from(secret, 'utf8');
      const b = Buffer.from(String(providedSecret), 'utf8');
      if (a.length !== b.length) return false;
      return timingSafeEqual(a, b);
    } catch { return false; }
  }

  formatResponse(response: USSDOutboundResponse): string {
    const prefix = response.continueSession ? 'CON' : 'END';
    return `${prefix} ${response.text}`;
  }

  responseContentType(): string { return 'text/plain'; }
}

// ---------------------------------------------------------------------------
// Generic provider (plain CON/END format, shared-secret header)
// Use this if your provider follows the same CON/END text protocol.
// ---------------------------------------------------------------------------

class GenericProvider implements USSDProviderInterface {
  readonly name = 'generic';

  parseRequest(body: Record<string, unknown>): USSDInboundRequest {
    return {
      sessionId:   String(body['sessionId'] ?? body['session_id'] ?? ''),
      phoneNumber: String(body['phoneNumber'] ?? body['phone_number'] ?? body['msisdn'] ?? ''),
      text:        String(body['text'] ?? body['input'] ?? ''),
      serviceCode: String(body['serviceCode'] ?? body['service_code'] ?? body['ussdCode'] ?? ''),
      raw:         body,
    };
  }

  verifyCallback(_body: Record<string, unknown>, headers: Record<string, string>): boolean {
    const secret = env.USSD_CALLBACK_SECRET;
    if (!secret) { providerLog.warn('USSD_CALLBACK_SECRET not set'); return !env.isProduction; }
    const provided = headers['x-ussd-secret'] ?? headers['authorization'];
    if (!provided) return false;
    try {
      const a = Buffer.from(secret); const b = Buffer.from(String(provided));
      if (a.length !== b.length) return false;
      return timingSafeEqual(a, b);
    } catch { return false; }
  }

  formatResponse(response: USSDOutboundResponse): string {
    return response.continueSession ? `CON ${response.text}` : `END ${response.text}`;
  }

  responseContentType(): string { return 'text/plain'; }
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

let _instance: USSDProviderInterface | null = null;

export function getUSSDProvider(): USSDProviderInterface {
  if (_instance) return _instance;

  if (!env.USSD_ENABLED && !env.ENABLE_USSD) {
    _instance = new StubProvider();
    return _instance;
  }

  const name = (env.USSD_PROVIDER || '').toLowerCase();
  switch (name) {
    case 'africas_talking':
    case 'africastalking':
    case 'at':
      _instance = new AfricasTalkingProvider();
      break;
    case 'generic':
      _instance = new GenericProvider();
      break;
    default:
      providerLog.warn({ provider: name }, 'Unknown USSD provider — using stub. Set USSD_PROVIDER to africas_talking or generic.');
      _instance = new StubProvider();
  }

  providerLog.info({ provider: _instance.name }, 'USSD provider initialised');
  return _instance;
}

/** Reset for testing */
export function resetProvider(): void { _instance = null; }
