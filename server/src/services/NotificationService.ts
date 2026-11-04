import { query } from '../config/db';
import { emitToUser } from '../realtime/socket';
import { Notification } from '../types';

export class NotificationService {
  static async create(
    userId: string,
    type: string,
    message: string,
    relatedId?: string
  ): Promise<Notification> {
    // Duplicate prevention: identical type+related item within 60s is not re-sent
    if (relatedId) {
      const dup = await query(
        `SELECT * FROM notifications WHERE user_id = $1 AND type = $2 AND related_id = $3 AND created_at > NOW() - INTERVAL '60 seconds' LIMIT 1;`,
        [userId, type, relatedId]
      );
      if (dup.rowCount) return dup.rows[0];
    }
    const res = await query(
      `INSERT INTO notifications (user_id, type, message, related_id, read)
       VALUES ($1, $2, $3, $4, false)
       RETURNING *;`,
      [userId, type, message, relatedId || null]
    );
    emitToUser(userId, 'notification', res.rows[0]);
    return res.rows[0];
  }

  static async getUserNotifications(userId: string, unreadOnly: boolean = false) {
    let sql = `
      SELECT * FROM notifications
      WHERE user_id = $1
    `;
    const params: any[] = [userId];

    if (unreadOnly) {
      sql += ' AND read = false';
    }

    sql += ' ORDER BY created_at DESC LIMIT 50;';
    const res = await query(sql, params);
    return res.rows;
  }

  static async markAsRead(notificationId: string, userId: string) {
    await query(
      `UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2;`,
      [notificationId, userId]
    );
  }

  static async markAllAsRead(userId: string) {
    await query(`UPDATE notifications SET read = true WHERE user_id = $1;`, [userId]);
  }
}
