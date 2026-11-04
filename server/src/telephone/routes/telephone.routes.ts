import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { TelephoneController } from '../controllers/telephone.controller';

const router = Router();

// Simulation endpoints are open only outside production or when the provider is the simulator.
const simulationGuard = (req: any, res: any, next: any) => {
  if (process.env.NODE_ENV === 'production' && (process.env.TELEPHONE_PROVIDER || 'simulation') !== 'simulation') {
    return res.status(403).json({ error: 'Simulation is disabled in production with a live telephony provider.' });
  }
  next();
};

// ==========================================
// TELEPHONE SIMULATION ENDPOINTS
// Models real cellular / basic phone calling WORKFORCE hotline
// ==========================================

// Worker dials WORKFORCE hotline
router.post('/simulate/incoming', simulationGuard, TelephoneController.simulateIncomingCall);

// Worker presses DTMF digit (1=Accept, 2=Reject, 3=Next, 9=Repeat, 0=End)
router.post('/simulate/dtmf', simulationGuard, TelephoneController.simulateDtmf);
router.post('/simulate/keypad', simulationGuard, TelephoneController.simulateDtmf); // Backward compatibility alias

// ==========================================
// OUTBOUND WORKER CALL FLOW (Employer -> Worker)
// ==========================================
router.post('/call-worker', authenticate, requireRole('EMPLOYER', 'ADMIN'), TelephoneController.callWorker);

// ==========================================
// TELEPHONY PROVIDER STATUS
// ==========================================
router.get('/status', TelephoneController.getProviderStatus);
router.get('/provider-status', TelephoneController.getProviderStatus);

// ==========================================
// TELEPHONY PROVIDER WEBHOOKS
// Inbound, DTMF and Status Webhooks (Supports both GET and POST for Exotel Passthru Applet)
// ==========================================
router.get('/webhook/call', TelephoneController.webhookCall);
router.post('/webhook/call', TelephoneController.webhookCall);

router.get('/webhook/dtmf', TelephoneController.webhookDtmf);
router.post('/webhook/dtmf', TelephoneController.webhookDtmf);

router.get('/webhook/status', TelephoneController.webhookStatus);
router.post('/webhook/status', TelephoneController.webhookStatus);

// ==========================================
// WORKER VOICE SETTINGS & HISTORY
// ==========================================
router.get('/workers', simulationGuard, TelephoneController.getSimulatableWorkers);

router.get(
  '/worker/settings',
  authenticate,
  requireRole('WORKER'),
  TelephoneController.getWorkerVoiceSettings
);

router.put(
  '/worker/settings',
  authenticate,
  requireRole('WORKER'),
  TelephoneController.updateWorkerVoiceSettings
);

router.get(
  '/worker/history',
  authenticate,
  requireRole('WORKER'),
  TelephoneController.getWorkerHistory
);

// ==========================================
// ADMIN TELEPHONY METRICS
// ==========================================
router.get(
  '/admin/metrics',
  authenticate,
  requireRole('ADMIN'),
  TelephoneController.getAdminMetrics
);

export default router;
