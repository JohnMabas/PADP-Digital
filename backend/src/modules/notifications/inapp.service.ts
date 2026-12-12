/**
 * src/modules/notifications/inapp.service.ts
 *
 * In-app notification service.
 * Creates, retrieves, marks-read, and archives in-app notifications.
 * Users only access their own notifications.
 */

import prisma from '../../config/database';
import { NotFoundError, AuthorizationError } from '../../common/errors/AppError';
import type { Prisma, NotificationCategory, NotificationPriority } from '@prisma/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CreateInAppOptions {
  userId: string;
  title: string;
  body: string;
  notificationType: string;
  category?: NotificationCategory;
  priority?: NotificationPriority;
  referenceId?: string | null;
  referenceType?: string | null;
  actionUrl?: string | null;
  expiresAt?: Date | null;
}

// ---------------------------------------------------------------------------
// createInAppNotification
// ---------------------------------------------------------------------------

export async function createInAppNotification(options: CreateInAppOptions): Promise<object> {
  return prisma.notification.create({
    data: {
      userId: options.userId,
      title: options.title,
      body: options.body,
      notificationType: options.notificationType,
      channel: 'IN_APP',
      status: 'UNREAD',
      category: options.category ?? 'SYSTEM',
      priority: options.priority ?? 'NORMAL',
      referenceId: options.referenceId ?? null,
      referenceType: options.referenceType ?? null,
      actionUrl: options.actionUrl ?? null,
      expiresAt: options.expiresAt ?? null,
    },
    select: notifSelect,
  });
}

const notifSelect = {
  id: true, userId: true, title: true, body: true, notificationType: true,
  channel: true, status: true, priority: true, category: true,
  referenceId: true, referenceType: true, actionUrl: true, expiresAt: true,
  readAt: true, createdAt: true,
} as const;

// ---------------------------------------------------------------------------
// listNotifications
// ---------------------------------------------------------------------------

export async function listNotifications(
  userId: string,
  query: { page?: number; pageSize?: number; status?: string; category?: string }
): Promise<{ notifications: object[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const now = new Date();

  const where: Prisma.NotificationWhereInput = {
    userId,
    channel: 'IN_APP',
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    ...(query.status ? { status: query.status as never } : {}),
    ...(query.category ? { category: query.category as never } : {}),
  };

  const [notifications, total] = await prisma.$transaction([
    prisma.notification.findMany({ where, select: notifSelect, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    prisma.notification.count({ where }),
  ]);

  return { notifications, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

// ---------------------------------------------------------------------------
// getNotification — with ownership check
// ---------------------------------------------------------------------------

export async function getNotification(notificationId: string, requestingUserId: string): Promise<object> {
  const n = await prisma.notification.findUnique({ where: { id: notificationId }, select: notifSelect });
  if (!n) throw new NotFoundError('Notification not found.');
  if ((n as { userId: string | null }).userId !== requestingUserId) {
    throw new AuthorizationError('You do not have permission to view this notification.');
  }
  return n;
}

// ---------------------------------------------------------------------------
// markRead
// ---------------------------------------------------------------------------

export async function markRead(notificationId: string, userId: string): Promise<object> {
  const n = await prisma.notification.findUnique({ where: { id: notificationId }, select: { id: true, userId: true, status: true } });
  if (!n) throw new NotFoundError('Notification not found.');
  if (n.userId !== userId) throw new AuthorizationError('You do not have permission to modify this notification.');
  if (n.status === 'READ') return prisma.notification.findUnique({ where: { id: notificationId }, select: notifSelect }) as Promise<object>;

  return prisma.notification.update({
    where: { id: notificationId },
    data: { status: 'READ', readAt: new Date() },
    select: notifSelect,
  });
}

// ---------------------------------------------------------------------------
// markAllRead
// ---------------------------------------------------------------------------

export async function markAllRead(userId: string): Promise<{ updated: number }> {
  const result = await prisma.notification.updateMany({
    where: { userId, status: 'UNREAD', channel: 'IN_APP' },
    data: { status: 'READ', readAt: new Date() },
  });
  return { updated: result.count };
}

// ---------------------------------------------------------------------------
// archiveNotification
// ---------------------------------------------------------------------------

export async function archiveNotification(notificationId: string, userId: string): Promise<object> {
  const n = await prisma.notification.findUnique({ where: { id: notificationId }, select: { id: true, userId: true } });
  if (!n) throw new NotFoundError('Notification not found.');
  if (n.userId !== userId) throw new AuthorizationError('You do not have permission to modify this notification.');

  return prisma.notification.update({
    where: { id: notificationId },
    data: { status: 'ARCHIVED' },
    select: notifSelect,
  });
}

// ---------------------------------------------------------------------------
// deleteNotification (soft: set expiresAt to now)
// ---------------------------------------------------------------------------

export async function deleteNotification(notificationId: string, userId: string): Promise<void> {
  const n = await prisma.notification.findUnique({ where: { id: notificationId }, select: { id: true, userId: true } });
  if (!n) throw new NotFoundError('Notification not found.');
  if (n.userId !== userId) throw new AuthorizationError('You do not have permission to delete this notification.');

  await prisma.notification.update({
    where: { id: notificationId },
    data: { expiresAt: new Date() },
  });
}

// ---------------------------------------------------------------------------
// getUnreadCount
// ---------------------------------------------------------------------------

export async function getUnreadCount(userId: string): Promise<{ count: number }> {
  const now = new Date();
  const count = await prisma.notification.count({
    where: {
      userId,
      status: 'UNREAD',
      channel: 'IN_APP',
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
  });
  return { count };
}
