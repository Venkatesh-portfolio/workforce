import { query } from '../config/db';

export interface TrustProfile {
  user_id: string;
  role: string;
  name: string;
  phone: string;
  phone_verification_badge: string;
  verification_status: string;
  completed_jobs_count: number;
  average_rating: number;
  total_ratings_count: number;
  cancellation_count: number;
  dispute_count: number;
  member_since: string;
}

export class TrustService {
  static async getTrustProfile(userId: string): Promise<TrustProfile> {
    const uRes = await query(
      `SELECT id, email, phone, role, created_at FROM users WHERE id = $1;`,
      [userId]
    );
    if (uRes.rowCount === 0) throw new Error('User not found.');
    const user = uRes.rows[0];

    let name = user.email.split('@')[0];
    let verificationStatus = 'NOT_VERIFIED';
    let cancellationCount = 0;

    if (user.role === 'WORKER') {
      const wRes = await query(
        `SELECT name, verification_status, cancellation_count FROM workers WHERE user_id = $1;`,
        [userId]
      );
      if (wRes.rowCount && wRes.rowCount > 0) {
        name = wRes.rows[0].name;
        verificationStatus = wRes.rows[0].verification_status;
        cancellationCount = wRes.rows[0].cancellation_count;
      }
    } else if (user.role === 'EMPLOYER') {
      const eRes = await query(
        `SELECT business_name, verification_status, cancellation_count FROM employers WHERE user_id = $1;`,
        [userId]
      );
      if (eRes.rowCount && eRes.rowCount > 0) {
        name = eRes.rows[0].business_name;
        verificationStatus = eRes.rows[0].verification_status;
        cancellationCount = eRes.rows[0].cancellation_count;
      }
    }

    // 1. Completed jobs from actual work_history table
    const jobsCountRes = await query(
      `SELECT COUNT(*)::int as count FROM work_history
       WHERE (worker_id = $1 OR employer_id = $1) AND status = 'COMPLETED';`,
      [userId]
    );
    const completedJobs = jobsCountRes.rows[0].count || 0;

    // 2. Average rating directly from ratings table
    const ratingRes = await query(
      `SELECT COUNT(*)::int as count, ROUND(AVG(score), 1)::float as avg_score
       FROM ratings WHERE ratee_id = $1;`,
      [userId]
    );
    const avgRating = ratingRes.rows[0].avg_score || 0.0;
    const totalRatings = ratingRes.rows[0].count || 0;

    // 3. Disputes count
    const disputeRes = await query(
      `SELECT COUNT(*)::int as count FROM disputes
       WHERE creator_id = $1 OR booking_id IN (
         SELECT id FROM bookings WHERE worker_id = $1 OR employer_id = $1
       );`,
      [userId]
    );
    const disputeCount = disputeRes.rows[0].count || 0;

    // Phone verification badge - clearly marked as TESTING VERIFICATION unless real SMS OTP is configured
    const otpProvider = process.env.SMS_OTP_PROVIDER || 'mock_testing';
    const phoneBadge =
      otpProvider === 'mock_testing'
        ? 'TESTING VERIFICATION'
        : 'SMS VERIFIED';

    return {
      user_id: user.id,
      role: user.role,
      name,
      phone: user.phone,
      phone_verification_badge: phoneBadge,
      verification_status: verificationStatus,
      completed_jobs_count: completedJobs,
      average_rating: avgRating,
      total_ratings_count: totalRatings,
      cancellation_count: cancellationCount,
      dispute_count: disputeCount,
      member_since: user.created_at,
    };
  }
}
