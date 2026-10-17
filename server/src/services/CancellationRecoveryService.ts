import { query, withTransaction } from '../config/db';
import { MatchingService } from './MatchingService';
import { OfferService } from './OfferService';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class CancellationRecoveryService {
  /**
   * Identifies candidate replacement workers for a cancelled booking
   */
  static async findReplacementsForCancelledBooking(
    bookingId: string,
    employerId: string
  ): Promise<{
    job: any;
    vacancies: number;
    recommendedWorkers: any[];
  }> {
    const bRes = await query(
      `SELECT b.*, j.id as job_id, j.title, j.wage, j.date, j.workers_needed, j.workers_confirmed,
              j.status as job_status, j.employer_id
       FROM bookings b
       JOIN jobs j ON b.job_id = j.id
       WHERE b.id = $1;`,
      [bookingId]
    );

    if (bRes.rowCount === 0) throw new Error('Booking not found.');
    const booking = bRes.rows[0];

    if (booking.employer_id !== employerId) {
      throw new Error('Not authorized to access recovery for this booking.');
    }

    const vacancies = Math.max(0, booking.workers_needed - booking.workers_confirmed);

    // Run matching engine for this job
    const matches = await MatchingService.getMatchesForJob(booking.job_id);

    // Filter out the worker who just cancelled
    const eligibleReplacements = matches
      .filter((m) => m.worker_id !== booking.worker_id && m.availability_score > 0)
      .slice(0, 5);

    return {
      job: {
        id: booking.job_id,
        title: booking.title,
        wage: booking.wage,
        date: booking.date,
        workers_needed: booking.workers_needed,
        workers_confirmed: booking.workers_confirmed,
      },
      vacancies: vacancies > 0 ? vacancies : 1,
      recommendedWorkers: eligibleReplacements,
    };
  }

  /**
   * Dispatches new offers to replacement workers selected by employer
   */
  static async dispatchReplacementOffers(
    bookingId: string,
    employerId: string,
    workerIds: string[]
  ): Promise<{
    offersDispatched: number;
    dispatchedTo: string[];
  }> {
    const bRes = await query(
      `SELECT b.*, j.id as job_id, j.title, j.wage, j.employer_id
       FROM bookings b
       JOIN jobs j ON b.job_id = j.id
       WHERE b.id = $1;`,
      [bookingId]
    );

    if (bRes.rowCount === 0) throw new Error('Booking not found.');
    const booking = bRes.rows[0];

    if (booking.employer_id !== employerId) {
      throw new Error('Not authorized to dispatch replacements.');
    }

    let count = 0;
    const dispatchedTo: string[] = [];

    for (const wId of workerIds) {
      try {
        await OfferService.sendOffer({
          job_id: booking.job_id,
          worker_id: wId,
          employer_id: employerId,
          wage: parseFloat(booking.wage),
          message: `Priority replacement opportunity for "${booking.title}".`,
        });
        count++;
        dispatchedTo.push(wId);
      } catch (err: any) {
        console.warn(`[CancellationRecovery] Could not dispatch to worker ${wId}:`, err.message);
      }
    }

    await AuditService.log('CANCELLATION_RECOVERY_DISPATCHED', employerId, booking.job_id, {
      original_booking_id: bookingId,
      dispatched_count: count,
      worker_ids: dispatchedTo,
    });

    return {
      offersDispatched: count,
      dispatchedTo,
    };
  }
}
