import { query } from '../config/db';

export class AuditService {
  static async log(
    eventType: string,
    userId: string | null,
    affectedId: string | null,
    changes: any = {}
  ): Promise<void> {
    try {
      await query(
        `INSERT INTO audit_logs (event_type, user_id, affected_id, changes)
         VALUES ($1, $2, $3, $4);`,
        [eventType, userId, affectedId, JSON.stringify(changes)]
      );
    } catch (err) {
      console.error('[AuditService] Failed to record audit log:', err);
    }
  }

  static async getLogs(filters: {
    eventType?: string;
    userId?: string;
    affectedId?: string;
    startDate?: string;
    limit?: number;
    offset?: number;
  }) {
    let sql = `
      SELECT al.*, u.email as user_email, u.role as user_role
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let pIdx = 1;

    if (filters.eventType) {
      sql += ` AND al.event_type = $${pIdx++}`;
      params.push(filters.eventType);
    }

    if (filters.userId) {
      sql += ` AND al.user_id = $${pIdx++}`;
      params.push(filters.userId);
    }

    if (filters.affectedId) {
      sql += ` AND al.affected_id = $${pIdx++}`;
      params.push(filters.affectedId);
    }

    if (filters.startDate) {
      sql += ` AND al.timestamp >= $${pIdx++}`;
      params.push(filters.startDate);
    }

    sql += ` ORDER BY al.timestamp DESC LIMIT $${pIdx++} OFFSET $${pIdx++}`;
    params.push(filters.limit || 50, filters.offset || 0);

    const res = await query(sql, params);
    return res.rows;
  }
}
