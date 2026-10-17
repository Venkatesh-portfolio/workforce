import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';
import { AuthService } from '../services/AuthService';

const router = Router();

// Public registration (with rate limiting protection)
router.post('/register', authRateLimiter({ maxRequests: 15, windowMs: 15 * 60 * 1000 }), async (req, res) => {
  try {
    const result = await AuthService.register(req.body);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Public login (with rate limiting protection)
router.post('/login', authRateLimiter({ maxRequests: 20, windowMs: 15 * 60 * 1000 }), async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      res.status(400).json({ error: 'Email/phone and password are required.' });
      return;
    }
    const result = await AuthService.login(identifier, password);
    res.json(result);
  } catch (err: any) {
    res.status(401).json({ error: err.message });
  }
});

// Get current authenticated user
router.get('/me', authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await AuthService.getMe(req.user!.id);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
