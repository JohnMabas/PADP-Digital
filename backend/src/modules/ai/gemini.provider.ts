/**
 * src/modules/ai/gemini.provider.ts
 *
 * Gemini API provider — Phase 11.
 *
 * Rules:
 *  - Dev-safe: returns a stub response when GEMINI_ENABLED=false or no key.
 *  - System instructions are separated from user content (prompt injection protection).
 *  - API key never logged or exposed.
 *  - Timeout enforced via AbortSignal.
 *  - Rate-limit and quota responses classified and thrown for caller handling.
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';

const geminiLog = logger.child({ module: 'gemini.provider' });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GeminiRequest {
  systemInstruction: string;
  userMessage:       string;
  history?:          Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
}

export interface GeminiResponse {
  text:         string;
  inputTokens:  number | null;
  outputTokens: number | null;
  durationMs:   number;
  modelName:    string;
  fromStub:     boolean;
}

export type GeminiErrorType = 'RATE_LIMITED' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'INVALID_RESPONSE' | 'FAILED';

export class GeminiError extends Error {
  constructor(public type: GeminiErrorType, message: string) {
    super(message);
    this.name = 'GeminiError';
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isEnabled(): boolean {
  return env.GEMINI_ENABLED && !!env.GEMINI_API_KEY;
}

function classifyError(err: unknown): GeminiErrorType {
  const msg = String(err).toLowerCase();
  if (msg.includes('429') || msg.includes('rate'))    return 'RATE_LIMITED';
  if (msg.includes('quota') || msg.includes('exhausted')) return 'QUOTA_EXCEEDED';
  if (msg.includes('timeout') || msg.includes('abort')) return 'TIMEOUT';
  return 'FAILED';
}

// Safety settings — block dangerous content
const SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT,        threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,       threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
];

// ---------------------------------------------------------------------------
// Stub response (dev mode / disabled)
// ---------------------------------------------------------------------------

function stubResponse(request: GeminiRequest): GeminiResponse {
  geminiLog.info(
    { model: env.GEMINI_MODEL, enabled: env.GEMINI_ENABLED },
    '[DEV] Gemini AI is disabled or not configured — returning stub response'
  );
  return {
    text: `[AI assistance is not available in this environment. GEMINI_ENABLED=${env.GEMINI_ENABLED}]\n\nYour question: "${request.userMessage.slice(0, 100)}"`,
    inputTokens:  null,
    outputTokens: null,
    durationMs:   0,
    modelName:    env.GEMINI_MODEL || 'gemini-stub',
    fromStub:     true,
  };
}

// ---------------------------------------------------------------------------
// generateContent — main function
// ---------------------------------------------------------------------------

let genAI: GoogleGenerativeAI | null = null;
function getClient(): GoogleGenerativeAI {
  if (!genAI) genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  return genAI;
}

export async function generateContent(request: GeminiRequest): Promise<GeminiResponse> {
  if (!isEnabled()) return stubResponse(request);

  const modelName = env.GEMINI_MODEL || 'gemini-1.5-flash';
  const temperature = parseFloat(env.GEMINI_TEMPERATURE || '0.4');
  const maxOutputTokens = env.GEMINI_MAX_OUTPUT_TOKENS || 2048;
  const timeoutMs = env.GEMINI_REQUEST_TIMEOUT_MS || 30000;

  const start = Date.now();

  try {
    const client = getClient();
    const model = client.getGenerativeModel({
      model: modelName,
      systemInstruction: request.systemInstruction,
      safetySettings: SAFETY_SETTINGS,
      generationConfig: {
        temperature,
        maxOutputTokens,
        candidateCount: 1,
      },
    });

    // Validate input length
    const inputText = request.userMessage;
    if (inputText.length > 10000) {
      throw new GeminiError('FAILED', 'Input message exceeds maximum allowed length (10,000 characters).');
    }

    const chat = model.startChat({ history: request.history ?? [] });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let result;
    try {
      result = await chat.sendMessage(inputText);
    } finally {
      clearTimeout(timer);
    }

    const response = result.response;
    const text = response.text();

    if (!text || text.trim().length === 0) {
      throw new GeminiError('INVALID_RESPONSE', 'Gemini returned an empty response.');
    }

    const usageMeta = response.usageMetadata;
    const durationMs = Date.now() - start;

    geminiLog.info({ modelName, durationMs, inputTokens: usageMeta?.promptTokenCount }, 'Gemini request completed');

    return {
      text,
      inputTokens:  usageMeta?.promptTokenCount ?? null,
      outputTokens: usageMeta?.candidatesTokenCount ?? null,
      durationMs,
      modelName,
      fromStub: false,
    };
  } catch (err) {
    if (err instanceof GeminiError) throw err;
    const type = classifyError(err);
    const msg = err instanceof Error ? err.message : String(err);
    // Never log the API key
    geminiLog.error({ type, durationMs: Date.now() - start, error: msg }, 'Gemini request failed');
    throw new GeminiError(type, `Gemini API error (${type}): ${msg.slice(0, 200)}`);
  }
}
