/**
 * src/infrastructure/logging/logger.ts
 *
 * Centralised logging service using Pino.
 *
 * Rules (from skills.md §33):
 *  - Log application startup, shutdown and unexpected errors.
 *  - Log relevant HTTP request information.
 *  - NEVER log passwords, cookies, tokens, API keys or personal information.
 *  - Use readable (pretty-printed) logs in development.
 *  - Use structured JSON logs in production (for log aggregators).
 *  - Log level is 'silent' in test environments to avoid noise.
 *
 * Usage:
 *   import logger from '@/infrastructure/logging/logger';
 *   logger.info('Server started on port 3001');
 *   logger.error({ err }, 'Unhandled exception');
 */

import pino from 'pino';
import { loggingConfig } from '../../config/app.config';

// ---------------------------------------------------------------------------
// Transport configuration
// ---------------------------------------------------------------------------
// (Transport is built inline below using pino.transport() when pretty-printing)

// ---------------------------------------------------------------------------
// Logger instance
// ---------------------------------------------------------------------------

const pinoOptions: pino.LoggerOptions = {
  level: loggingConfig.level,
  base: {
    service: 'padp-digital-backend',
  },
  // Redact sensitive fields that should never appear in logs
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-api-key"]',
      'body.password',
      'body.passwordConfirm',
      'body.sessionSecret',
      '*.apiKey',
      '*.api_key',
      '*.secret',
      '*.password',
    ],
    censor: '[REDACTED]',
  },
  serializers: {
    err: pino.stdSerializers.err,
    req: (req: { method: string; url: string; remoteAddress?: string }) => ({
      method: req.method,
      url: req.url,
      // Do not log full headers — they may contain cookies or auth tokens
    }),
    res: (res: { statusCode: number }) => ({
      statusCode: res.statusCode,
    }),
  },
};

const logger = loggingConfig.prettyPrint
  ? pino(
      pinoOptions,
      pino.transport({
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
          ignore: 'pid,hostname',
          messageFormat: '{msg}',
        },
      })
    )
  : pino(pinoOptions);

export default logger;

// ---------------------------------------------------------------------------
// Child logger factory for module-scoped loggers
// ---------------------------------------------------------------------------

/**
 * Creates a child logger with a module name attached to every log line.
 * Use this in individual modules for context-aware logging.
 *
 * Example:
 *   const log = createModuleLogger('health');
 *   log.info('Health check passed');
 */
export function createModuleLogger(moduleName: string): pino.Logger {
  return logger.child({ module: moduleName });
}
