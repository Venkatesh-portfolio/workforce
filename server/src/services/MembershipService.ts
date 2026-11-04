import crypto from 'crypto';
import { query, withTransaction } from '../config/db';
import { Membership, MembershipTier } from '../types';
import { AuditService } from './AuditService';

export class MembershipService {
  /**
   * Retrieves active membership for a user, creating a free baseline if absent
   */
  static async getUserMembership(userId: string, userRole: string): Promise<Membership> {
    const res = await query(
      `SELECT * FROM memberships WHERE user_id = $1 AND status = 'ACTIVE' ORDER BY created_at DESC LIMIT 1;`,
      [userId]
    );

    if (res.rowCount && res.rowCount > 0) {
      return res.rows[0];
    }

    // Default tier
    const defaultTier: MembershipTier = userRole === 'WORKER' ? 'FREE_WORKER' : 'FREE_EMPLOYER';
    const insertRes = await query(
      `INSERT INTO memberships (user_id, tier, status)
       VALUES ($1, $2, 'ACTIVE')
       RETURNING *;`,
      [userId, defaultTier]
    );
    return insertRes.rows[0];
  }

  /**
   * Creates a simulated backend payment order for membership upgrade
   */
  static async createUpgradeOrder(userId: string, targetTier: 'PRO_EMPLOYER'): Promise<{
    orderId: string;
    amount: number;
    currency: string;
    tier: string;
    mode: 'TEST_SANDBOX';
    description: string;
  }> {
    const orderId = `ORDER-MEM-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const amount = 999.00; // INR 999 for 30-day Pro Employer tier

    return {
      orderId,
      amount,
      currency: 'INR',
      tier: targetTier,
      mode: 'TEST_SANDBOX',
      description: 'WORKFORCE Pro Employer Membership (30 Days Priority Dispatch & Unlimited Jobs)',
    };
  }

  /**
   * Verifies and activates membership upgrade upon validated payment callback
   */
  static async verifyAndActivateMembership(params: {
    userId: string;
    orderId: string;
    paymentReference: string;
    targetTier: 'PRO_EMPLOYER';
    signature?: string;
  }): Promise<Membership> {
    const { userId, orderId, paymentReference, targetTier } = params;

    if (!paymentReference || !orderId) {
      throw new Error('Valid orderId and paymentReference are required for activation.');
    }

    // Server-side verification. Demo mode is refused in production; Razorpay requires a valid HMAC signature.
    const gateway = process.env.PAYMENT_GATEWAY || 'demo';
    let mode = 'TEST_SANDBOX';
    if (gateway === 'razorpay') {
      const secret = process.env.RAZORPAY_KEY_SECRET;
      if (!secret || !params.signature) throw new Error('Payment signature verification failed.');
      const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentReference}`).digest('hex');
      const a = Buffer.from(expected);
      const b = Buffer.from(String(params.signature));
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error('Payment signature verification failed.');
      mode = 'LIVE_RAZORPAY';
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error('Payments are not enabled yet. No membership was activated.');
    } else if (!/^DEMO-/.test(paymentReference)) {
      throw new Error('Demo mode accepts only DEMO- payment references.');
    }

    return await withTransaction(async (client) => {
      // Check for duplicate processing using payment_reference
      const existing = await client.query(
        `SELECT * FROM memberships WHERE payment_reference = $1;`,
        [paymentReference]
      );
      if (existing.rowCount && existing.rowCount > 0) {
        return existing.rows[0];
      }

      // Expire old active memberships for this user
      await client.query(
        `UPDATE memberships SET status = 'EXPIRED', updated_at = NOW() WHERE user_id = $1 AND status = 'ACTIVE';`,
        [userId]
      );

      // Create new 30-day Pro membership
      const newMembershipRes = await client.query(
        `INSERT INTO memberships (
           user_id, tier, status, started_at, expires_at, payment_reference
         ) VALUES ($1, $2, 'ACTIVE', NOW(), NOW() + INTERVAL '30 days', $3)
         RETURNING *;`,
        [userId, targetTier, paymentReference]
      );

      const membership = newMembershipRes.rows[0];

      await AuditService.log('MEMBERSHIP_UPGRADED', userId, membership.id, {
        tier: targetTier,
        payment_reference: paymentReference,
        order_id: orderId,
        mode,
      });

      return membership;
    });
  }
}
