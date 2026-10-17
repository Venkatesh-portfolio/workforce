import { query, withTransaction } from '../config/db';
import { Dispute, DisputeCategory, DisputeStatus } from '../types';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class DisputeService {
  static async createDispute(data: {
    creator_id: string;
    booking_id: string;
    category: DisputeCategory;
    description: string;
  }): Promise<Dispute> {
    // Verify booking
    const bRes = await query(
      `SELECT * FROM bookings WHERE id = $1;`,
      [data.booking_id]
    );
    if (bRes.rowCount === 0) throw new Error('Booking not found.');
    const booking = bRes.rows[0];

    const isParty =
      booking.worker_id === data.creator_id || booking.employer_id === data.creator_id;
    if (!isParty) {
      throw new Error('Only parties to the booking may file a dispute.');
    }

    const res = await query(
      `INSERT INTO disputes (creator_id, booking_id, category, description, status)
       VALUES ($1, $2, $3, $4, 'OPEN')
       RETURNING *;`,
      [data.creator_id, data.booking_id, data.category, data.description]
    );
    const dispute: Dispute = res.rows[0];

    // Notify other party and admin
    const otherPartyId =
      booking.worker_id === data.creator_id ? booking.employer_id : booking.worker_id;

    await NotificationService.create(
      otherPartyId,
      'DISPUTE_CREATED',
      `A dispute has been raised regarding your booking for job. Category: ${data.category}`,
      dispute.id
    );

    await AuditService.log('DISPUTE_CREATED', data.creator_id, dispute.id, {
      booking_id: data.booking_id,
      category: data.category,
    });

    return dispute;
  }

  static async getDisputes(userId?: string, role?: string): Promise<Dispute[]> {
    let sql = `
      SELECT d.*, u.email as creator_email,
             j.title as job_title, b.worker_id, b.employer_id
      FROM disputes d
      JOIN users u ON d.creator_id = u.id
      JOIN bookings b ON d.booking_id = b.id
      JOIN jobs j ON b.job_id = j.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (role === 'WORKER') {
      sql += ` AND (d.creator_id = $1 OR b.worker_id = $1)`;
      params.push(userId);
    } else if (role === 'EMPLOYER') {
      sql += ` AND (d.creator_id = $1 OR b.employer_id = $1)`;
      params.push(userId);
    }
    // Admin sees all disputes

    sql += ` ORDER BY d.created_at DESC;`;
    const res = await query(sql, params);
    return res.rows;
  }

  static async resolveDispute(
    disputeId: string,
    adminId: string,
    resolution: string,
    status: DisputeStatus = 'RESOLVED'
  ) {
    return await withTransaction(async (client) => {
      const dRes = await client.query(
        `SELECT d.*, b.worker_id, b.employer_id
         FROM disputes d
         JOIN bookings b ON d.booking_id = b.id
         WHERE d.id = $1 FOR UPDATE;`,
        [disputeId]
      );
      if (dRes.rowCount === 0) throw new Error('Dispute not found.');
      const dispute = dRes.rows[0];

      await client.query(
        `UPDATE disputes
         SET status = $1, resolution = $2, resolved_at = NOW()
         WHERE id = $3;`,
        [status, resolution, disputeId]
      );

      // Notify both parties
      await NotificationService.create(
        dispute.creator_id,
        'DISPUTE_RESOLVED',
        `Your dispute has been ${status}. Resolution: ${resolution}`,
        disputeId
      );

      const otherParty =
        dispute.creator_id === dispute.worker_id ? dispute.employer_id : dispute.worker_id;

      await NotificationService.create(
        otherParty,
        'DISPUTE_RESOLVED',
        `Dispute on booking has been ${status}. Resolution: ${resolution}`,
        disputeId
      );

      await AuditService.log('DISPUTE_RESOLVED', adminId, disputeId, {
        status,
        resolution,
      });

      return { success: true, message: `Dispute marked as ${status}.` };
    });
  }
}
