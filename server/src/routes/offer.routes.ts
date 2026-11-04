import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { OfferService } from '../services/OfferService';
import { DispatchService } from '../services/DispatchService';

const router = Router();

// Send an offer (Employer)
router.post('/send', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const { job_id, worker_id, wage, message } = req.body;
    const offer = await OfferService.sendOffer({
      job_id,
      worker_id,
      employer_id: req.user!.id,
      wage: parseFloat(wage),
      message,
    });
    res.status(201).json(offer);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Accept offer (Worker)
router.post('/:id/accept', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const result = await OfferService.acceptOffer(req.params.id, req.user!.id);
    await DispatchService.onOfferAccepted(result.booking.job_id, result.booking.employer_id).catch(() => {});
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Reject offer (Worker)
router.post('/:id/reject', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const result = await OfferService.rejectOffer(req.params.id, req.user!.id);
    DispatchService.onOfferRejected(req.params.id).catch(() => {});
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get worker's offers
router.get('/worker', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const offers = await OfferService.getWorkerOffers(req.user!.id);
    res.json(offers);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get employer's sent offers
router.get('/employer', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const offers = await OfferService.getEmployerOffers(req.user!.id);
    res.json(offers);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
