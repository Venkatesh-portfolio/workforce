import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { DisputeService } from '../services/DisputeService';

const router = Router();

// Create dispute
router.post('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const { booking_id, category, description } = req.body;
    const dispute = await DisputeService.createDispute({
      creator_id: req.user!.id,
      booking_id,
      category,
      description,
    });
    res.status(201).json(dispute);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get user disputes
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const disputes = await DisputeService.getDisputes(req.user!.id, req.user!.role);
    res.json(disputes);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Resolve dispute (Admin only)
router.post('/:id/resolve', authenticate, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { resolution, status } = req.body;
    const result = await DisputeService.resolveDispute(
      req.params.id,
      req.user!.id,
      resolution,
      status || 'RESOLVED'
    );
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
