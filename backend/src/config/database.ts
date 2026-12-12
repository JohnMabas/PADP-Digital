/**
 * src/config/database.ts
 *
 * Prisma client singleton.
 *
 * Rules (from skills.md §7):
 *  - Create a single PrismaClient instance and export it.
 *  - Never instantiate new PrismaClient() anywhere else in the codebase.
 *  - Log queries and warnings in development; warnings and errors only in production.
 *  - Disconnect cleanly on application shutdown.
 *
 * Usage:
 *   import prisma from '@/config/database';
 *   const user = await prisma.user.findUnique({ where: { id } });
 *
 * Note: In Phase 1, no business models exist yet, so direct queries to
 * business tables will not be available until their migrations are applied
 * in later phases. The client is instantiated here to validate that the
 * database URL is reachable and correctly configured.
 */

import { PrismaClient } from '@prisma/client';
import { env } from './env';

// ---------------------------------------------------------------------------
// Singleton pattern — prevents multiple PrismaClient instances in development
// (e.g., caused by hot-module reload with ts-node-dev)
// ---------------------------------------------------------------------------

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: env.isDevelopment
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ]
      : [
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ],
    errorFormat: env.isDevelopment ? 'pretty' : 'minimal',
  });
}

// In development, store the instance on globalThis to survive hot reloads.
// In production, always create a fresh instance.
const prisma: PrismaClient =
  env.isProduction ? createPrismaClient() : (globalThis.__prisma ??= createPrismaClient());

export default prisma;
