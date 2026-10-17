import { query, withTransaction } from '../config/db';
import { WorkAgreement } from '../types';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class AgreementService {
  /**
   * Generates a binding digital work agreement upon confirmed booking
   */
  static async createAgreementForBooking(bookingId: string): Promise<WorkAgreement> {
    const bookingRes = await query(
      `SELECT b.*, j.id as job_id, j.title as job_title, j.wage, j.payment_frequency,
              j.date as agreed_date, j.start_time, j.end_time, j.description,
              j.additional_conditions, l.name as location_name,
              w.name as worker_name, e.business_name as employer_name
       FROM bookings b
       JOIN jobs j ON b.job_id = j.id
       JOIN workers w ON b.worker_id = w.user_id
       JOIN employers e ON b.employer_id = e.user_id
       LEFT JOIN locations l ON j.location_id = l.id
       WHERE b.id = $1;`,
      [bookingId]
    );

    if (bookingRes.rowCount === 0) throw new Error('Booking not found for agreement creation.');
    const b = bookingRes.rows[0];

    const responsibilities = b.description
      ? `${b.description}${b.additional_conditions ? ` | Conditions: ${b.additional_conditions}` : ''}`
      : 'Perform scheduled daily wage work according to site directions and safety standards.';

    const insertRes = await query(
      `INSERT INTO work_agreements (
         booking_id, job_id, worker_id, employer_id, agreed_wage,
         payment_frequency, agreed_date, start_time, end_time,
         location_name, responsibilities, worker_confirmed, worker_confirmed_at,
         employer_confirmed, employer_confirmed_at, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, NOW(), true, NOW(), 'ACTIVE')
       RETURNING *;`,
      [
        b.id,
        b.job_id,
        b.worker_id,
        b.employer_id,
        b.wage,
        b.payment_frequency || 'DAILY',
        b.agreed_date,
        b.start_time,
        b.end_time,
        b.location_name || 'Designated Job Site',
        responsibilities,
      ]
    );

    const agreement = insertRes.rows[0];
    await AuditService.log('WORK_AGREEMENT_CREATED', b.employer_id, agreement.id, {
      booking_id: b.id,
      worker_id: b.worker_id,
      agreed_wage: b.wage,
    });

    return agreement;
  }

  /**
   * Retrieves agreement for a given booking with authorization check
   */
  static async getAgreementByBooking(bookingId: string, actorId: string): Promise<WorkAgreement> {
    const res = await query(
      `SELECT wa.*, j.title as job_title, w.name as worker_name, e.business_name as employer_name
       FROM work_agreements wa
       JOIN jobs j ON wa.job_id = j.id
       JOIN workers w ON wa.worker_id = w.user_id
       JOIN employers e ON wa.employer_id = e.user_id
       WHERE wa.booking_id = $1;`,
      [bookingId]
    );

    if (res.rowCount === 0) throw new Error('Work agreement not found.');
    const agreement = res.rows[0];

    if (agreement.worker_id !== actorId && agreement.employer_id !== actorId) {
      throw new Error('Not authorized to view this work agreement.');
    }

    return agreement;
  }

  /**
   * Worker acknowledges and signs digital work agreement
   */
  static async workerAcknowledge(agreementId: string, workerId: string) {
    const res = await query(
      `UPDATE work_agreements
       SET worker_confirmed = true, worker_confirmed_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND worker_id = $2
       RETURNING *;`,
      [agreementId, workerId]
    );

    if (res.rowCount === 0) throw new Error('Agreement not found or unauthorized.');
    await AuditService.log('WORK_AGREEMENT_ACKNOWLEDGED', workerId, agreementId, { status: 'CONFIRMED' });
    return res.rows[0];
  }
}
