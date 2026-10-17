import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { CancellationRecoveryService } from '../services/CancellationRecoveryService';

const router = Router();

// Find replacement candidates for a cancelled booking
router.get('/:bookingId/replacements', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const result = await CancellationRecoveryService.findReplacementsForCancelledBooking(
      req.params.bookingId,
      req.user!.id
    );
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Dispatch offers to selected replacement workers
router.post('/:bookingId/dispatch', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const { workerIds } = req.body;
    if (!Array.isArray(workerIds) || workerIds.length === 0) {
      res.status(400).json({ error: 'At least one replacement worker must be selected.' });
      return;
    }

    const result = await CancellationRecoveryService.dispatchReplacementOffers(
      req.params.bookingId,
      req.user!.id,
      workerIds
    );
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
