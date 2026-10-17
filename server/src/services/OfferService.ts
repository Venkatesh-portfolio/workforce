import { query, withTransaction } from '../config/db';
import { JobOffer } from '../types';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class OfferService {
  static async sendOffer(data: {
    job_id: string;
    worker_id: string;
    employer_id: string;
    wage: number;
    message?: string;
  }): Promise<JobOffer> {
    return await withTransaction(async (client) => {
      // 1. Verify Job and Capacity
      const jobRes = await client.query(
        `SELECT * FROM jobs WHERE id = $1 FOR UPDATE;`,
        [data.job_id]
      );
      if (jobRes.rowCount === 0) throw new Error('Job not found.');
      const job = jobRes.rows[0];

      if (job.employer_id !== data.employer_id) {
        throw new Error('Only the job poster can send offers for this job.');
      }

      if (job.workers_confirmed >= job.workers_needed) {
        throw new Error('Job is already completely filled.');
      }

      if (!['OPEN', 'PARTIALLY_FILLED'].includes(job.status)) {
        throw new Error(`Cannot send offers for a job with status ${job.status}.`);
      }

      // 2. Verify Worker
      const workerRes = await client.query(
        `SELECT * FROM workers WHERE user_id = $1;`,
        [data.worker_id]
      );
      if (workerRes.rowCount === 0) throw new Error('Worker not found.');
      const worker = workerRes.rows[0];

      if (worker.availability_status === 'UNAVAILABLE' || worker.availability_status === 'OFFLINE') {
        throw new Error(`Worker is currently marked as ${worker.availability_status}.`);
      }

      // 3. Check for conflicting bookings
      const conflictRes = await client.query(
        `SELECT b.id FROM bookings b
         JOIN jobs j ON b.job_id = j.id
         WHERE b.worker_id = $1
           AND b.status IN ('CONFIRMED', 'ACTIVE')
           AND j.date = $2
           AND NOT (j.end_time <= $3 OR j.start_time >= $4);`,
        [data.worker_id, job.date, job.start_time, job.end_time]
      );

      if (conflictRes.rowCount && conflictRes.rowCount > 0) {
        throw new Error('Worker already has a confirmed booking during this job time.');
      }

      // 4. Check for existing pending offer for same job and worker
      const existingOffer = await client.query(
        `SELECT id FROM job_offers WHERE job_id = $1 AND worker_id = $2 AND status = 'PENDING';`,
        [data.job_id, data.worker_id]
      );
      if (existingOffer.rowCount && existingOffer.rowCount > 0) {
        throw new Error('A pending offer is already active for this worker on this job.');
      }

      // Offer expiry: 24 hours or job start time, whichever is earlier
      const expiry = new Date();
      expiry.setHours(expiry.getHours() + 24);

      const offerRes = await client.query(
        `INSERT INTO job_offers (
           job_id, worker_id, employer_id, wage, date, time, expiry, status, message
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', $8)
         RETURNING *;`,
        [
          data.job_id,
          data.worker_id,
          data.employer_id,
          data.wage,
          job.date,
          job.start_time,
          expiry.toISOString(),
          data.message || 'You have received an employment offer.',
        ]
      );
      const offer: JobOffer = offerRes.rows[0];

      // Notify Worker
      await NotificationService.create(
        data.worker_id,
        'NEW_OFFER',
        `New job offer for "${job.title}" at ₹${data.wage}.`,
        offer.id
      );

      await AuditService.log('OFFER_SENT', data.employer_id, offer.id, {
        job_id: data.job_id,
        worker_id: data.worker_id,
        wage: data.wage,
      });

      return offer;
    });
  }

  static async acceptOffer(offerId: string, workerId: string) {
    return await withTransaction(async (client) => {
      // Lock offer row
      const offerRes = await client.query(
        `SELECT * FROM job_offers WHERE id = $1 FOR UPDATE;`,
        [offerId]
      );
      if (offerRes.rowCount === 0) throw new Error('Offer not found.');
      const offer = offerRes.rows[0];

      if (offer.worker_id !== workerId) {
        throw new Error('You are not authorized to accept this offer.');
      }

      if (offer.status !== 'PENDING') {
        throw new Error(`Offer is already ${offer.status}.`);
      }

      if (new Date() > new Date(offer.expiry)) {
        await client.query(`UPDATE job_offers SET status = 'EXPIRED' WHERE id = $1;`, [offerId]);
        throw new Error('This offer has expired.');
      }

      // Lock job row and re-verify capacity
      const jobRes = await client.query(
        `SELECT * FROM jobs WHERE id = $1 FOR UPDATE;`,
        [offer.job_id]
      );
      if (jobRes.rowCount === 0) throw new Error('Associated job no longer exists.');
      const job = jobRes.rows[0];

      if (job.workers_confirmed >= job.workers_needed) {
        await client.query(`UPDATE job_offers SET status = 'CANCELLED' WHERE id = $1;`, [offerId]);
        throw new Error('Sorry, all positions for this job have just been filled.');
      }

      // Check for overlapping bookings
      const conflictRes = await client.query(
        `SELECT b.id FROM bookings b
         JOIN jobs j ON b.job_id = j.id
         WHERE b.worker_id = $1
           AND b.status IN ('CONFIRMED', 'ACTIVE')
           AND j.date = $2
           AND NOT (j.end_time <= $3 OR j.start_time >= $4);`,
        [workerId, job.date, job.start_time, job.end_time]
      );

      if (conflictRes.rowCount && conflictRes.rowCount > 0) {
        throw new Error('You already have another confirmed booking during this timeframe.');
      }

      // Update offer status
      await client.query(`UPDATE job_offers SET status = 'ACCEPTED' WHERE id = $1;`, [offerId]);

      // Create booking with status 'CONFIRMED'
      const bookingRes = await client.query(
        `INSERT INTO bookings (job_id, worker_id, employer_id, offer_id, status)
         VALUES ($1, $2, $3, $4, 'CONFIRMED')
         RETURNING *;`,
        [job.id, workerId, job.employer_id, offerId]
      );
      const booking = bookingRes.rows[0];

      // Increment confirmed workers
      const newConfirmed = job.workers_confirmed + 1;
      const newJobStatus =
        newConfirmed >= job.workers_needed ? 'FILLED' : 'PARTIALLY_FILLED';

      await client.query(
        `UPDATE jobs SET workers_confirmed = $1, status = $2, updated_at = NOW() WHERE id = $3;`,
        [newConfirmed, newJobStatus, job.id]
      );

      // Notify employer
      await NotificationService.create(
        job.employer_id,
        'OFFER_ACCEPTED',
        `A worker accepted your offer for "${job.title}". Booking confirmed.`,
        booking.id
      );

      // Notify worker
      await NotificationService.create(
        workerId,
        'BOOKING_CONFIRMED',
        `Booking confirmed for "${job.title}" on ${job.date}.`,
        booking.id
      );

      // Audit log
      await AuditService.log('OFFER_ACCEPTED', workerId, booking.id, {
        job_id: job.id,
        offer_id: offerId,
        new_confirmed: newConfirmed,
      });

      return { success: true, booking, job_status: newJobStatus };
    });
  }

  static async rejectOffer(offerId: string, workerId: string) {
    return await withTransaction(async (client) => {
      const offerRes = await client.query(
        `SELECT * FROM job_offers WHERE id = $1 FOR UPDATE;`,
        [offerId]
      );
      if (offerRes.rowCount === 0) throw new Error('Offer not found.');
      const offer = offerRes.rows[0];

      if (offer.worker_id !== workerId) {
        throw new Error('You are not authorized to respond to this offer.');
      }

      if (offer.status !== 'PENDING') {
        throw new Error(`Offer is already ${offer.status}.`);
      }

      await client.query(`UPDATE job_offers SET status = 'REJECTED' WHERE id = $1;`, [offerId]);

      // Notify employer
      await NotificationService.create(
        offer.employer_id,
        'OFFER_REJECTED',
        `Worker declined the offer for job.`,
        offerId
      );

      await AuditService.log('OFFER_REJECTED', workerId, offerId, {
        job_id: offer.job_id,
      });

      return { success: true, message: 'Offer declined.' };
    });
  }

  static async getWorkerOffers(workerId: string) {
    const res = await query(
      `SELECT jo.*, j.title as job_title, j.category, j.date, j.start_time, j.end_time,
              e.business_name as employer_name, l.name as location_name
       FROM job_offers jo
       JOIN jobs j ON jo.job_id = j.id
       JOIN employers e ON jo.employer_id = e.user_id
       LEFT JOIN locations l ON j.location_id = l.id
       WHERE jo.worker_id = $1
       ORDER BY jo.created_at DESC;`,
      [workerId]
    );
    return res.rows;
  }

  static async getEmployerOffers(employerId: string) {
    const res = await query(
      `SELECT jo.*, j.title as job_title, w.name as worker_name, w.photo_url as worker_photo
       FROM job_offers jo
       JOIN jobs j ON jo.job_id = j.id
       JOIN workers w ON jo.worker_id = w.user_id
       WHERE jo.employer_id = $1
       ORDER BY jo.created_at DESC;`,
      [employerId]
    );
    return res.rows;
  }
}
