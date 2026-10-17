import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { MatchingService } from '../services/MatchingService';

const router = Router();

// Get matches for a specific job (Employer looking for workers)
router.get('/job/:jobId', authenticate, requireRole('EMPLOYER', 'ADMIN'), async (req, res) => {
  try {
    const matches = await MatchingService.getMatchesForJob(req.params.jobId);
    res.json(matches);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get matched jobs for the authenticated worker
router.get('/worker/my-matches', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const matches = await MatchingService.getMatchesForWorker(req.user!.id);
    res.json(matches);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Calculate single match
router.get('/calculate/:jobId/:workerId', authenticate, async (req, res) => {
  try {
    const match = await MatchingService.calculateMatch(req.params.jobId, req.params.workerId);
    res.json(match);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
