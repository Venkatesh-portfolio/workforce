import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { MembershipService } from '../services/MembershipService';
import { query } from '../config/db';

const router = Router();

// Get current membership
router.get('/me', authenticate, async (req: AuthRequest, res) => {
  try {
    const membership = await MembershipService.getUserMembership(req.user!.id, req.user!.role);
    res.json(membership);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Create membership upgrade order
router.post('/create-order', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const order = await MembershipService.createUpgradeOrder(req.user!.id, 'PRO_EMPLOYER');
    res.json(order);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Verify and activate membership upgrade
router.post('/verify-payment', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const { orderId, paymentReference, signature } = req.body;
    const membership = await MembershipService.verifyAndActivateMembership({
      userId: req.user!.id,
      orderId,
      paymentReference,
      targetTier: 'PRO_EMPLOYER',
      signature,
    });
    res.json(membership);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Razorpay webhook (signature verified on raw body, idempotent by event id)
router.post('/webhook/razorpay', async (req: any, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    res.status(503).json({ error: 'Razorpay webhook not configured.' });
    return;
  }
  const crypto = await import('crypto');
  const expected = crypto.createHmac('sha256', secret).update(req.rawBody || '').digest('hex');
  const got = String(req.headers['x-razorpay-signature'] || '');
  if (expected.length !== got.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(got))) {
    res.status(401).json({ error: 'Invalid signature.' });
    return;
  }
  const eventId = String(req.headers['x-razorpay-event-id'] || req.body?.id || '');
  const r = await query(
    `INSERT INTO payment_gateway_events (gateway, event_id, event_type, payload) VALUES ('razorpay', $1, $2, $3)
     ON CONFLICT (gateway, event_id) DO NOTHING RETURNING id;`,
    [eventId, String(req.body?.event || 'unknown'), JSON.stringify(req.body || {})]
  );
  res.json({ received: true, duplicate: !r.rowCount });
});

export default router;
