import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { MembershipService } from '../services/MembershipService';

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
    const { orderId, paymentReference } = req.body;
    const membership = await MembershipService.verifyAndActivateMembership({
      userId: req.user!.id,
      orderId,
      paymentReference,
      targetTier: 'PRO_EMPLOYER',
    });
    res.json(membership);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
