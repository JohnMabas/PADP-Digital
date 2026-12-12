/**
 * src/modules/notifications/preference.service.ts
 *
 * Notification preference management.
 * Users control per-category email and in-app notification settings.
 *
 * Rules:
 *  - ACCOUNT and SECURITY categories are always enabled regardless of preference.
 *  - Users can only modify their own preferences.
 *  - Missing preferences are created with sensible defaults on first read.
 */

import prisma from '../../config/database';
import type { Prisma } from '@prisma/client';

// Categories that cannot be disabled (essential communications)
export const ESSENTIAL_CATEGORIES = new Set(['ACCOUNT', 'SECURITY']);

const DEFAULT_CATEGORIES: Record<string, boolean> = {
  ACCOUNT: true,
  FARMER: true,
  EXTENSION: true,
  ENQUIRY: true,
  ADVISORY: true,
  PROGRAMME: true,
  APPLICATION: true,
  BENEFICIARY: true,
  SYSTEM: true,
  SECURITY: true,
};

// ---------------------------------------------------------------------------
// getOrCreatePreference
// ---------------------------------------------------------------------------

export async function getOrCreatePreference(userId: string): Promise<object> {
  const existing = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (existing) return existing;

  return prisma.notificationPreference.create({
    data: {
      userId,
      inAppEnabled: true,
      emailEnabled: true,
      emailCategories: DEFAULT_CATEGORIES as Prisma.InputJsonValue,
      inAppCategories: DEFAULT_CATEGORIES as Prisma.InputJsonValue,
    },
  });
}

// ---------------------------------------------------------------------------
// updatePreference
// ---------------------------------------------------------------------------

export async function updatePreference(
  userId: string,
  input: {
    inAppEnabled?: boolean;
    emailEnabled?: boolean;
    emailCategories?: Record<string, boolean>;
    inAppCategories?: Record<string, boolean>;
  }
): Promise<object> {
  // Ensure essential categories cannot be disabled
  if (input.emailCategories) {
    for (const cat of ESSENTIAL_CATEGORIES) {
      input.emailCategories[cat] = true;
    }
  }
  if (input.inAppCategories) {
    for (const cat of ESSENTIAL_CATEGORIES) {
      input.inAppCategories[cat] = true;
    }
  }

  return prisma.notificationPreference.upsert({
    where: { userId },
    create: {
      userId,
      inAppEnabled: input.inAppEnabled ?? true,
      emailEnabled: input.emailEnabled ?? true,
      emailCategories: (input.emailCategories ?? DEFAULT_CATEGORIES) as Prisma.InputJsonValue,
      inAppCategories: (input.inAppCategories ?? DEFAULT_CATEGORIES) as Prisma.InputJsonValue,
    },
    update: {
      ...(input.inAppEnabled !== undefined ? { inAppEnabled: input.inAppEnabled } : {}),
      ...(input.emailEnabled !== undefined ? { emailEnabled: input.emailEnabled } : {}),
      ...(input.emailCategories ? { emailCategories: input.emailCategories as Prisma.InputJsonValue } : {}),
      ...(input.inAppCategories ? { inAppCategories: input.inAppCategories as Prisma.InputJsonValue } : {}),
    },
  });
}

// ---------------------------------------------------------------------------
// shouldSendEmail — checks if user wants email for a given category
// ---------------------------------------------------------------------------

export async function shouldSendEmail(userId: string, category: string): Promise<boolean> {
  // Essential categories always go through
  if (ESSENTIAL_CATEGORIES.has(category)) return true;

  const pref = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (!pref) return true; // Default: enabled

  if (!pref.emailEnabled) return false;

  const cats = pref.emailCategories as Record<string, boolean> | null;
  if (!cats) return true;
  // If category not in preferences, default to enabled
  return cats[category] !== false;
}

// ---------------------------------------------------------------------------
// shouldSendInApp — checks if user wants in-app for a given category
// ---------------------------------------------------------------------------

export async function shouldSendInApp(userId: string, category: string): Promise<boolean> {
  if (ESSENTIAL_CATEGORIES.has(category)) return true;

  const pref = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (!pref) return true;

  if (!pref.inAppEnabled) return false;

  const cats = pref.inAppCategories as Record<string, boolean> | null;
  if (!cats) return true;
  return cats[category] !== false;
}
