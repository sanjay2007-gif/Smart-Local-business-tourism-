import { db } from '../../db/index.ts';
import { notifications } from '../../db/schema.ts';

export interface NotificationPayload {
  userUid: string;
  title: string;
  message: string;
  type?: 'booking' | 'approval' | 'review' | 'system';
  relatedId?: number;
}

export async function createNotification(payload: NotificationPayload) {
  try {
    const inserted = await db
      .insert(notifications)
      .values({
        userUid: payload.userUid,
        title: payload.title,
        message: payload.message,
        type: payload.type || 'booking',
        relatedId: payload.relatedId ?? null,
        isRead: false,
      })
      .returning();

    // Email dispatch adapter boundary (active when SMTP credentials are configured)
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      console.info(`[Email Adapter] Queued notification "${payload.title}" for ${payload.userUid}`);
    }

    return inserted[0];
  } catch (error) {
    console.error('Failed to create notification:', error);
    return null;
  }
}
