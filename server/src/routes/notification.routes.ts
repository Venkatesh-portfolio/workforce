import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { NotificationService } from '../services/NotificationService';

const router = Router();

// Get notifications
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const unreadOnly = req.query.unread === 'true';
    const notifications = await NotificationService.getUserNotifications(
      req.user!.id,
      unreadOnly
    );
    res.json(notifications);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Mark one as read
router.put('/:id/read', authenticate, async (req: AuthRequest, res) => {
  try {
    await NotificationService.markAsRead(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Mark all as read
router.put('/read-all', authenticate, async (req: AuthRequest, res) => {
  try {
    await NotificationService.markAllAsRead(req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
