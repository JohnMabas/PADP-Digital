/**
 * src/server.ts
 *
 * HTTP server entry point.
 *
 * Responsibilities:
 *  - Import env validation first (exits cleanly if required vars are missing).
 *  - Create the Express application.
 *  - Start the HTTP server.
 *  - Handle graceful shutdown on SIGTERM and SIGINT.
 *
 * Rules (from skills.md §39):
 *  - Graceful shutdown: wait up to 10 seconds for in-flight requests,
 *    then disconnect Prisma and exit.
 *  - Log startup and shutdown events.
 *  - Never start the server if required environment variables are missing.
 *
 * This file is the production entry point: `node dist/server.js`
 * It is NOT imported in tests — tests import app.ts directly.
 */

// Environment validation must run before any other import
// that might read process.env directly
import './config/env';

import http from 'http';
import { createApp } from './app';
import prisma from './config/database';
import { logger } from './infrastructure/logging';
import { serverConfig, apiConfig } from './config/app.config';
import { env } from './config/env';

const serverLog = logger.child({ module: 'server' });

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

async function bootstrap(): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);

  // Start listening
  server.listen(serverConfig.port, () => {
    serverLog.info(
      {
        port: serverConfig.port,
        env: env.NODE_ENV,
        apiPrefix: apiConfig.basePath,
        healthUrl: `http://localhost:${serverConfig.port}${apiConfig.basePath}/health`,
      },
      `PADP Digital API started on port ${serverConfig.port} [${env.NODE_ENV}]`
    );
  });

  // -------------------------------------------------------------------------
  // Graceful shutdown
  // -------------------------------------------------------------------------

  async function shutdown(signal: string): Promise<void> {
    serverLog.info(`${signal} received — starting graceful shutdown.`);

    const shutdownTimer = setTimeout(() => {
      serverLog.error('Graceful shutdown timed out — forcing exit.');
      process.exit(1);
    }, serverConfig.gracefulShutdownTimeoutMs);

    // Prevent the timer from blocking the event loop
    shutdownTimer.unref();

    // Stop accepting new connections; wait for in-flight requests to complete
    server.close(async () => {
      serverLog.info('HTTP server closed.');

      try {
        await prisma.$disconnect();
        serverLog.info('Prisma disconnected.');
      } catch (err) {
        serverLog.error({ err }, 'Error disconnecting Prisma during shutdown.');
      }

      clearTimeout(shutdownTimer);
      serverLog.info('Shutdown complete.');
      process.exit(0);
    });
  }

  // Render sends SIGTERM when scaling down or redeploying
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Ctrl+C in development
  process.on('SIGINT', () => shutdown('SIGINT'));

  // -------------------------------------------------------------------------
  // Uncaught exception handling — log and exit
  // The process should be restarted by the process manager (Render, PM2).
  // -------------------------------------------------------------------------

  process.on('uncaughtException', (err: Error) => {
    serverLog.error({ err }, 'Uncaught exception — shutting down.');
    process.exit(1);
  });

  process.on('unhandledRejection', (reason: unknown) => {
    serverLog.error({ reason }, 'Unhandled promise rejection — shutting down.');
    process.exit(1);
  });
}

bootstrap().catch((err: Error) => {
  // If bootstrap itself fails (e.g., port already in use), log and exit
  console.error('[PADP Digital] Failed to start server:', err.message);
  process.exit(1);
});
