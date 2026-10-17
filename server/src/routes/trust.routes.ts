import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { TrustService } from '../services/TrustService';

const router = Router();

// Get own trust profile
router.get('/me', authenticate, async (req: AuthRequest, res) => {
  try {
    const profile = await TrustService.getTrustProfile(req.user!.id);
    res.json(profile);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get trust profile for specific user
router.get('/user/:userId', async (req, res) => {
  try {
    const profile = await TrustService.getTrustProfile(req.params.userId);
    res.json(profile);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
