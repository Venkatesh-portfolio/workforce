import { query, withTransaction } from '../config/db';
import { Booking } from '../types';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class BookingService {
  /**
   * Transitions a confirmed booking to ACTIVE when job work starts
   */
  static async startBooking(bookingId: string, actorId: string) {
    return await withTransaction(async (client) => {
      const bRes = await client.query(
        `SELECT b.*, j.title as job_title, j.employer_id, j.date
         FROM bookings b
         JOIN jobs j ON b.job_id = j.id
         WHERE b.id = $1 FOR UPDATE;`,
        [bookingId]
      );
      if (bRes.rowCount === 0) throw new Error('Booking not found.');
      const booking = bRes.rows[0];

      // Verification: only the employer, the worker, or an admin can start
      const isAuthorized =
        booking.employer_id === actorId || booking.worker_id === actorId;
      if (!isAuthorized) {
        throw new Error('Not authorized to start this booking.');
      }

      if (booking.status !== 'CONFIRMED') {
        throw new Error(`Cannot start booking in '${booking.status}' status.`);
      }

      // Update booking status
      await client.query(
        `UPDATE bookings SET status = 'ACTIVE', started_at = NOW() WHERE id = $1;`,
        [bookingId]
      );

      // Update worker availability status to 'WORKING'
      await client.query(
        `UPDATE workers SET availability_status = 'WORKING' WHERE user_id = $1;`,
        [booking.worker_id]
      );

      // Update job status to ACTIVE
      await client.query(
        `UPDATE jobs SET status = 'ACTIVE', updated_at = NOW() WHERE id = $1;`,
        [booking.job_id]
      );

      await NotificationService.create(
        booking.worker_id,
        'JOB_STARTING',
        `Work has commenced for "${booking.job_title}".`,
        bookingId
      );

      await NotificationService.create(
        booking.employer_id,
        'JOB_STARTING',
        `Work started on booking for "${booking.job_title}".`,
        bookingId
      );

      await AuditService.log('JOB_STARTED', actorId, bookingId, {
        worker_id: booking.worker_id,
        job_id: booking.job_id,
      });

      return { success: true, message: 'Work started successfully.' };
    });
  }

  /**
   * Completes a booking, creates payment record, work history, and rating requests
   */
  static async completeBooking(bookingId: string, employerId: string) {
    return await withTransaction(async (client) => {
      const bRes = await client.query(
        `SELECT b.*, j.title as job_title, j.wage, j.date, j.employer_id, j.workers_needed
         FROM bookings b
         JOIN jobs j ON b.job_id = j.id
         WHERE b.id = $1 FOR UPDATE;`,
        [bookingId]
      );
      if (bRes.rowCount === 0) throw new Error('Booking not found.');
      const booking = bRes.rows[0];

      if (booking.employer_id !== employerId) {
        throw new Error('Only the employer who owns this job can mark it as complete.');
      }

      if (!['CONFIRMED', 'ACTIVE'].includes(booking.status)) {
        throw new Error(`Booking cannot be completed from status '${booking.status}'.`);
      }

      // 1. Mark booking completed
      await client.query(
        `UPDATE bookings SET status = 'COMPLETED', completed_at = NOW() WHERE id = $1;`,
        [bookingId]
      );

      // 2. Check if worker has any remaining active bookings
      const activeCheck = await client.query(
        `SELECT id FROM bookings WHERE worker_id = $1 AND status = 'ACTIVE' AND id != $2;`,
        [booking.worker_id, bookingId]
      );

      // Worker returns to AVAILABLE if no other active booking remains
      if (activeCheck.rowCount === 0) {
        await client.query(
          `UPDATE workers SET availability_status = 'AVAILABLE' WHERE user_id = $1;`,
          [booking.worker_id]
        );
      }

      // 3. Create Demo Payment record (PENDING confirmation)
      const paymentRef = `DEMO-PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      await client.query(
        `INSERT INTO payments (payer_id, worker_id, employer_id, booking_id, amount, currency, status, reference, method)
         VALUES ($1, $2, $3, $4, $5, 'INR', 'PENDING', $6, 'DEMO_UPI')
         ON CONFLICT DO NOTHING;`,
        [employerId, booking.worker_id, employerId, bookingId, booking.wage, paymentRef]
      );

      // 4. Create Work History record
      await client.query(
        `INSERT INTO work_history (worker_id, employer_id, job_id, booking_id, date, status)
         VALUES ($1, $2, $3, $4, $5, 'COMPLETED');`,
        [booking.worker_id, employerId, booking.job_id, bookingId, booking.date]
      );

      // 5. Check if all bookings for this job are completed
      const pendingBookings = await client.query(
        `SELECT id FROM bookings WHERE job_id = $1 AND status != 'COMPLETED';`,
        [booking.job_id]
      );
      if (pendingBookings.rowCount === 0) {
        await client.query(`UPDATE jobs SET status = 'COMPLETED', updated_at = NOW() WHERE id = $1;`, [booking.job_id]);
      }

      // 6. Notify worker & employer
      await NotificationService.create(
        booking.worker_id,
        'JOB_COMPLETED',
        `Job "${booking.job_title}" marked completed by employer. Demo payment pending confirmation.`,
        bookingId
      );
      await NotificationService.create(
        booking.worker_id,
        'RATING_REQUEST',
        `Please rate your employer for "${booking.job_title}".`,
        bookingId
      );
      await NotificationService.create(
        employerId,
        'RATING_REQUEST',
        `Please rate the worker for "${booking.job_title}".`,
        bookingId
      );

      await AuditService.log('JOB_COMPLETED', employerId, bookingId, {
        job_id: booking.job_id,
        worker_id: booking.worker_id,
        amount: booking.wage,
      });

      return { success: true, message: 'Work completed. Demo payment created.' };
    });
  }

  static async getWorkerBookings(workerId: string) {
    const res = await query(
      `SELECT b.*, j.title as job_title, j.category, j.date, j.start_time, j.end_time, j.wage,
              e.business_name as employer_name, e.contact_name, l.name as location_name,
              ue.phone as employer_phone, ue.email as employer_email
       FROM bookings b
       JOIN jobs j ON b.job_id = j.id
       JOIN employers e ON b.employer_id = e.user_id
       JOIN users ue ON e.user_id = ue.id
       LEFT JOIN locations l ON j.location_id = l.id
       WHERE b.worker_id = $1
       ORDER BY j.date DESC, b.created_at DESC;`,
      [workerId]
    );
    return res.rows;
  }

  static async getEmployerBookings(employerId: string) {
    const res = await query(
      `SELECT b.*, j.title as job_title, j.date, j.start_time, j.end_time, j.wage,
              w.name as worker_name, w.photo_url as worker_photo,
              uw.phone as worker_phone, uw.email as worker_email
       FROM bookings b
       JOIN jobs j ON b.job_id = j.id
       JOIN workers w ON b.worker_id = w.user_id
       JOIN users uw ON w.user_id = uw.id
       WHERE b.employer_id = $1
       ORDER BY j.date DESC, b.created_at DESC;`,
      [employerId]
    );
    return res.rows;
  }
}
