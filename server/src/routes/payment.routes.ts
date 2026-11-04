import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { PaymentService } from '../services/PaymentService';

const router = Router();

// Get payments for current user
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const payments = await PaymentService.getPaymentsForUser(
      req.user!.id,
      req.user!.role
    );
    res.json(payments);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Confirm demo payment (Employer)
router.post('/:id/confirm', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const payment = await PaymentService.confirmPayment(req.params.id, req.user!.id);
    res.json({
      success: true,
      message: 'DEMO PAYMENT RECORDED — NO REAL MONEY TRANSFERRED',
      payment,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
