import { query } from '../config/db';
import { Rating } from '../types';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class RatingService {
  static async submitRating(data: {
    rater_id: string;
    ratee_id: string;
    booking_id: string;
    score: number;
    feedback?: string;
  }): Promise<Rating> {
    if (data.score < 1 || data.score > 5) {
      throw new Error('Rating score must be between 1 and 5.');
    }

    // Verify booking is COMPLETED
    const bRes = await query(
      `SELECT * FROM bookings WHERE id = $1;`,
      [data.booking_id]
    );
    if (bRes.rowCount === 0) throw new Error('Booking not found.');
    const booking = bRes.rows[0];

    if (booking.status !== 'COMPLETED') {
      throw new Error('Ratings can only be submitted for COMPLETED bookings.');
    }

    const isValidParty =
      (booking.worker_id === data.rater_id && booking.employer_id === data.ratee_id) ||
      (booking.employer_id === data.rater_id && booking.worker_id === data.ratee_id);

    if (!isValidParty) {
      throw new Error('You are not a verified party in this booking.');
    }

    // Insert with unique constraint
    try {
      const res = await query(
        `INSERT INTO ratings (rater_id, ratee_id, booking_id, score, feedback)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *;`,
        [data.rater_id, data.ratee_id, data.booking_id, data.score, data.feedback || null]
      );
      const rating = res.rows[0];

      // Notify ratee
      await NotificationService.create(
        data.ratee_id,
        'RATING_RECEIVED',
        `You received a new ${data.score}-star rating!`,
        rating.id
      );

      await AuditService.log('RATING_SUBMITTED', data.rater_id, rating.id, {
        ratee_id: data.ratee_id,
        booking_id: data.booking_id,
        score: data.score,
      });

      return rating;
    } catch (err: any) {
      if (err.code === '23505') {
        throw new Error('You have already submitted a rating for this booking.');
      }
      throw err;
    }
  }

  static async getRatingsForUser(userId: string) {
    const res = await query(
      `SELECT r.*, u.email as rater_email,
              CASE
                WHEN w.name IS NOT NULL THEN w.name
                WHEN e.business_name IS NOT NULL THEN e.business_name
                ELSE u.email
              END as rater_name
       FROM ratings r
       JOIN users u ON r.rater_id = u.id
       LEFT JOIN workers w ON r.rater_id = w.user_id
       LEFT JOIN employers e ON r.rater_id = e.user_id
       WHERE r.ratee_id = $1
       ORDER BY r.created_at DESC;`,
      [userId]
    );

    const statsRes = await query(
      `SELECT
         COUNT(*)::int as total_ratings,
         ROUND(AVG(score), 1)::float as average_rating
       FROM ratings
       WHERE ratee_id = $1;`,
      [userId]
    );

    return {
      ratings: res.rows,
      summary: {
        total_ratings: statsRes.rows[0].total_ratings || 0,
        average_rating: statsRes.rows[0].average_rating || 0.0,
      },
    };
  }
}
