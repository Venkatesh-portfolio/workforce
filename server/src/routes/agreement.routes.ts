import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { AgreementService } from '../services/AgreementService';

const router = Router();

// Get agreement for booking
router.get('/booking/:bookingId', authenticate, async (req: AuthRequest, res) => {
  try {
    const agreement = await AgreementService.getAgreementByBooking(req.params.bookingId, req.user!.id);
    res.json(agreement);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

// Worker signs/acknowledges agreement
router.post('/:id/acknowledge', authenticate, async (req: AuthRequest, res) => {
  try {
    const updated = await AgreementService.workerAcknowledge(req.params.id, req.user!.id);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
