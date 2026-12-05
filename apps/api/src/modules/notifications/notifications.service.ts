import type { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { getFirebaseMessaging } from '../../config/firebase.js';
import { logger } from '../../config/logger.js';
import { sendEmail } from '../../utils/email.js';
import { env } from '../../config/env.js';

export interface DispatchNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  titleAm: string;
  body: string;
  bodyAm: string;
  linkUrl?: string;
  metadata?: Record<string, unknown>;
  sendEmailNotification?: boolean;
  sendPushNotification?: boolean;
}

export async function dispatchNotification(input: DispatchNotificationInput) {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      email: true,
      name: true,
      preferredLanguage: true,
      fcmTokens: { select: { token: true } },
    },
  });

  if (!user) return null;

  let emailSent = false;
  let pushSent = false;

  const isAmharic = user.preferredLanguage === 'am';
  const localizedTitle = isAmharic ? input.titleAm : input.title;
  const localizedBody = isAmharic ? input.bodyAm : input.body;

  if (input.sendEmailNotification !== false) {
    emailSent = await sendEmail({
      to: user.email,
      subject: `${localizedTitle} — LocalBook`,
      heading: localizedTitle,
      bodyHtml: `<p>Hello ${user.name},</p><p>${localizedBody}</p>`,
      ctaLabel: input.linkUrl ? (isAmharic ? 'ዝርዝሮችን ይመልከቱ' : 'View in LocalBook') : undefined,
      ctaUrl: input.linkUrl ? `${env.APP_URL}${input.linkUrl}` : undefined,
    });
  }

  if (input.sendPushNotification !== false && user.fcmTokens.length > 0) {
    const messaging = getFirebaseMessaging();
    if (messaging) {
      try {
        const tokens = user.fcmTokens.map((t) => t.token);
        const result = await messaging.sendEachForMulticast({
          tokens,
          notification: {
            title: localizedTitle,
            body: localizedBody,
          },
          data: {
            type: input.type,
            linkUrl: input.linkUrl ?? '/account/notifications',
          },
        });
        pushSent = result.successCount > 0;

        // Clean up expired/invalid FCM tokens
        const invalidTokens: string[] = [];
        result.responses.forEach((resp, idx) => {
          if (
            !resp.success &&
            (resp.error?.code === 'messaging/registration-token-not-registered' ||
              resp.error?.code === 'messaging/invalid-registration-token')
          ) {
            const badToken = tokens[idx];
            if (badToken) invalidTokens.push(badToken);
          }
        });
        if (invalidTokens.length > 0) {
          await prisma.fcmToken.deleteMany({ where: { token: { in: invalidTokens } } });
        }
      } catch (err) {
        logger.warn({ err, userId: user.id }, 'Failed to send FCM push notification');
      }
    }
  }

  return prisma.notification.create({
    data: {
      userId: user.id,
      type: input.type,
      title: input.title,
      titleAm: input.titleAm,
      body: input.body,
      bodyAm: input.bodyAm,
      linkUrl: input.linkUrl ?? null,
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      emailSent,
      pushSent,
    },
  });
}

export async function listUserNotifications(userId: string, page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);
  return { items, total, unreadCount };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  return prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { isRead: true },
  });
}

export async function markAllNotificationsRead(userId: string) {
  return prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
}
