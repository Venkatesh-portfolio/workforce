import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { IVRService } from '../services/IVRService';

const router = Router();

// Get current IVR voice prompt
router.get('/prompt', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const lang = (req.query.lang as 'en' | 'te' | 'hi') || 'en';
    const prompt = await IVRService.getSessionPrompt(req.user!.id, lang);
    res.json({
      disclaimer: 'IVR SIMULATION — NOT A REAL TELEPHONE CALL',
      prompt,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Process keypad press
router.post('/keypad', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const { key, offer_id, lang } = req.body;
    if (!key) {
      res.status(400).json({ error: 'Keypad key value is required.' });
      return;
    }
    const result = await IVRService.handleKeypadInput({
      worker_id: req.user!.id,
      key: String(key),
      offer_id,
      lang: lang || 'en',
    });
    res.json({
      disclaimer: 'IVR SIMULATION — NOT A REAL TELEPHONE CALL',
      ...result,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
