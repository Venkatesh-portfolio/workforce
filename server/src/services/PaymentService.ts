import { query, withTransaction } from '../config/db';
import { Payment } from '../types';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class PaymentService {
  /**
   * Confirms and completes a pending demo payment
   */
  static async confirmPayment(paymentId: string, employerId: string): Promise<Payment> {
    return await withTransaction(async (client) => {
      const pRes = await client.query(
        `SELECT p.*, j.title as job_title, w.name as worker_name
         FROM payments p
         JOIN bookings b ON p.booking_id = b.id
         JOIN jobs j ON b.job_id = j.id
         JOIN workers w ON p.worker_id = w.user_id
         WHERE p.id = $1 FOR UPDATE;`,
        [paymentId]
      );
      if (pRes.rowCount === 0) throw new Error('Payment record not found.');
      const payment = pRes.rows[0];

      if (payment.payer_id !== employerId) {
        throw new Error('Not authorized to confirm this payment.');
      }

      if (payment.status === 'COMPLETED') {
        return { ...payment, is_demo: true };
      }

      const updateRes = await client.query(
        `UPDATE payments
         SET status = 'COMPLETED', timestamp = NOW()
         WHERE id = $1
         RETURNING *;`,
        [paymentId]
      );
      const updatedPayment = updateRes.rows[0];

      // Notify Worker
      await NotificationService.create(
        payment.worker_id,
        'PAYMENT_RECORDED',
        `₹${payment.amount} DEMO PAYMENT RECORDED for "${payment.job_title}". (Demo Payment — No Real Money Transferred)`,
        paymentId
      );

      await AuditService.log('PAYMENT_RECORDED', employerId, paymentId, {
        amount: payment.amount,
        worker_id: payment.worker_id,
        method: payment.method,
        status: 'COMPLETED',
        note: 'DEMO PAYMENT — NO REAL MONEY TRANSFERRED',
      });

      return { ...updatedPayment, is_demo: true };
    });
  }

  static async getPaymentsForUser(userId: string, role: string): Promise<Payment[]> {
    let sql = `
      SELECT p.*, j.title as job_title,
             w.name as worker_name, e.business_name as employer_name
      FROM payments p
      JOIN bookings b ON p.booking_id = b.id
      JOIN jobs j ON b.job_id = j.id
      JOIN workers w ON p.worker_id = w.user_id
      JOIN employers e ON p.employer_id = e.user_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (role === 'WORKER') {
      sql += ` AND p.worker_id = $1`;
      params.push(userId);
    } else if (role === 'EMPLOYER') {
      sql += ` AND p.employer_id = $1`;
      params.push(userId);
    }

    sql += ` ORDER BY p.timestamp DESC;`;
    const res = await query(sql, params);
    return res.rows.map((r) => ({ ...r, is_demo: true }));
  }
}
