import { Request, Response } from 'express';
import { query } from '../../config/db';
import { AuthRequest } from '../../middleware/auth';
import { TelephoneService } from '../services/TelephoneService';

export class TelephoneController {
  /**
   * POST /api/telephone/simulate/incoming
   * Simulates an incoming call from a basic phone / Nokia to the WORKFORCE hotline
   */
  static async simulateIncomingCall(req: Request, res: Response) {
    try {
      const { callerNumber, language } = req.body;
      if (!callerNumber) {
        return res.status(400).json({ error: 'Caller phone number is required.' });
      }

      const result = await TelephoneService.handleIncomingCall({
        callerNumber,
        language: language || 'en',
      });

      return res.json({
        disclaimer: 'SIMULATION MODE — NO REAL CALL',
        ...result,
      });
    } catch (err: any) {
      console.error('[TelephoneController] Incoming call simulation failed:', err);
      return res.status(500).json({ error: err.message || 'Call simulation error' });
    }
  }

  /**
   * POST /api/telephone/simulate/dtmf
   * Simulates DTMF button press (1=Accept, 2=Reject, 3=Next, 9=Repeat, 0=End)
   */
  static async simulateDtmf(req: Request, res: Response) {
    try {
      const { callId, key, dtmf, language } = req.body;
      const effectiveKey = key !== undefined && key !== null ? key : dtmf;
      if (!callId || effectiveKey === undefined || effectiveKey === null) {
        return res.status(400).json({ error: 'callId and key/dtmf are required.' });
      }

      const result = await TelephoneService.handleDTMFInput({
        callId,
        key: String(effectiveKey).trim(),
        lang: language,
      });

      return res.json({
        disclaimer: 'SIMULATION MODE — NO REAL CALL',
        ...result,
      });
    } catch (err: any) {
      console.error('[TelephoneController] DTMF simulation failed:', err);
      return res.status(500).json({ error: err.message || 'DTMF processing error' });
    }
  }

  /**
   * POST /api/telephone/call-worker
   * Initiates outbound call to worker with job offer details (Employer Flow B)
   */
  static async callWorker(req: Request, res: Response) {
    try {
      const { offerId, workerId, jobId, language } = req.body;
      if (!offerId && (!workerId || !jobId)) {
        return res.status(400).json({ error: 'Either offerId or both workerId and jobId must be provided.' });
      }

      const result = await TelephoneService.initiateOutboundCall({
        offerId,
        workerId,
        jobId,
        language: language || 'en',
      });

      return res.json({
        disclaimer: 'SIMULATION MODE — NO REAL CALL',
        ...result,
      });
    } catch (err: any) {
      console.error('[TelephoneController] Call worker failed:', err);
      return res.status(500).json({ error: err.message || 'Call worker error' });
    }
  }

  /**
   * GET /api/telephone/provider-status
   * Retrieve active provider information (SIMULATION vs EXOTEL)
   */
  static async getProviderStatus(_req: Request, res: Response) {
    try {
      const status = TelephoneService.getProviderStatus();
      return res.json(status);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Helper to verify webhook secret if configured
   */
  private static verifyWebhookSecret(req: Request): boolean {
    const secret = process.env.EXOTEL_WEBHOOK_SECRET;
    // Without a secret, webhooks are accepted only outside production
    if (!secret) return process.env.NODE_ENV !== 'production';

    const token =
      req.query.token ||
      req.headers['x-exotel-token'] ||
      req.headers['x-webhook-secret'] ||
      (req.body && req.body.token);

    const a = Buffer.from(String(token || ''));
    const b = Buffer.from(secret);
    return a.length === b.length && require('crypto').timingSafeEqual(a, b);
  }

  /**
   * GET/POST /api/telephone/webhook/call
   * Webhook endpoint for inbound/outbound call event
   */
  static async webhookCall(req: Request, res: Response) {
    try {
      if (!TelephoneController.verifyWebhookSecret(req)) {
        return res.status(401).json({ error: 'Unauthorized webhook request.' });
      }

      const payload = { ...req.query, ...req.body };
      const result = await TelephoneService.handleCallWebhook(payload);

      if (req.query.format === 'xml' || req.headers.accept?.includes('xml')) {
        return res.type('application/xml').send((result as any).exoml || '<Response/>');
      }

      return res.json(result);
    } catch (err: any) {
      console.error('[TelephoneController] Webhook call error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET/POST /api/telephone/webhook/dtmf
   * Webhook endpoint for DTMF collection
   */
  static async webhookDtmf(req: Request, res: Response) {
    try {
      if (!TelephoneController.verifyWebhookSecret(req)) {
        return res.status(401).json({ error: 'Unauthorized webhook request.' });
      }

      const payload = { ...req.query, ...req.body };
      const result = await TelephoneService.handleDtmfWebhook(payload);

      if (req.query.format === 'xml' || req.headers.accept?.includes('xml')) {
        return res.type('application/xml').send((result as any).exoml || '<Response/>');
      }

      return res.json(result);
    } catch (err: any) {
      console.error('[TelephoneController] Webhook DTMF error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET/POST /api/telephone/webhook/status
   * Webhook endpoint for call status/hangup
   */
  static async webhookStatus(req: Request, res: Response) {
    try {
      if (!TelephoneController.verifyWebhookSecret(req)) {
        return res.status(401).json({ error: 'Unauthorized webhook request.' });
      }

      const payload = { ...req.query, ...req.body };
      const result = await TelephoneService.handleStatusWebhook(payload);
      return res.json(result);
    } catch (err: any) {
      console.error('[TelephoneController] Webhook status error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET /api/telephone/workers
   * Helper endpoint for the Simulator UI to list workers and their phone numbers
   */
  static async getSimulatableWorkers(req: Request, res: Response) {
    try {
      const result = await query(
        `SELECT u.id, u.phone, w.name, w.experience_years, w.preferred_wage,
                w.availability_status, w.voice_enabled, w.languages
         FROM users u
         JOIN workers w ON u.id = w.user_id
         ORDER BY w.name ASC LIMIT 20;`
      );
      return res.json({ workers: result.rows });
    } catch (err: any) {
      console.error('[TelephoneController] Error fetching simulatable workers:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET /api/telephone/worker/settings
   * Retrieve telephone voice access settings for current worker
   */
  static async getWorkerVoiceSettings(req: AuthRequest, res: Response) {
    try {
      const workerId = req.user!.id;
      const settings = await TelephoneService.getWorkerVoiceSettings(workerId);
      return res.json({ settings });
    } catch (err: any) {
      console.error('[TelephoneController] Error fetching voice settings:', err);
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * PUT /api/telephone/worker/settings
   * Update telephone voice access settings for current worker
   */
  static async updateWorkerVoiceSettings(req: AuthRequest, res: Response) {
    try {
      const workerId = req.user!.id;
      const result = await TelephoneService.updateWorkerVoiceSettings(workerId, req.body);
      return res.json(result);
    } catch (err: any) {
      console.error('[TelephoneController] Error updating voice settings:', err);
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * GET /api/telephone/worker/history
   * Retrieve recent telephone calls for logged-in worker
   */
  static async getWorkerHistory(req: AuthRequest, res: Response) {
    try {
      const workerId = req.user!.id;
      const history = await TelephoneService.getWorkerCallHistory(workerId);
      return res.json({ history });
    } catch (err: any) {
      console.error('[TelephoneController] Error fetching worker call history:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET /api/telephone/admin/metrics
   * Telephony analytics for Admin Dashboard
   */
  static async getAdminMetrics(req: Request, res: Response) {
    try {
      const metrics = await TelephoneService.getAdminMetrics();
      return res.json(metrics);
    } catch (err: any) {
      console.error('[TelephoneController] Error fetching admin telephony metrics:', err);
      return res.status(500).json({ error: err.message });
    }
  }
}
