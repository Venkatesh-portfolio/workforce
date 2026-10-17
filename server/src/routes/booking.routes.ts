import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { BookingService } from '../services/BookingService';

const router = Router();

// Get bookings for current worker
router.get('/worker', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const bookings = await BookingService.getWorkerBookings(req.user!.id);
    res.json(bookings);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get bookings for current employer
router.get('/employer', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const bookings = await BookingService.getEmployerBookings(req.user!.id);
    res.json(bookings);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Start booking (transitions to ACTIVE, worker becomes WORKING)
router.post('/:id/start', authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await BookingService.startBooking(req.params.id, req.user!.id);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Complete booking (Employer completes work, creates payment and work history)
router.post('/:id/complete', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const result = await BookingService.completeBooking(req.params.id, req.user!.id);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
