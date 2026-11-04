import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { AuditService } from '../services/AuditService';

const router = Router();
router.use(authenticate);

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable().optional();
const schema = z.object({
  in_app: z.boolean().optional(),
  email: z.boolean().optional(),
  sms: z.boolean().optional(),
  push: z.boolean().optional(),
  voice_calls: z.boolean().optional(),
  sound_alerts: z.boolean().optional(),
  quiet_hours_start: time,
  quiet_hours_end: time,
  marketing_consent: z.boolean().optional(),
});

router.get('/notifications', async (req: AuthRequest, res) => {
  const r = await query('SELECT * FROM notification_preferences WHERE user_id = $1;', [req.user!.id]);
  res.json(r.rows[0] || { user_id: req.user!.id, in_app: true, email: true, sms: false, push: true, voice_calls: true, sound_alerts: true, quiet_hours_start: null, quiet_hours_end: null, marketing_consent: false });
});

router.put('/notifications', async (req: AuthRequest, res, next) => {
  try {
    const p = schema.parse(req.body);
    const r = await query(
      `INSERT INTO notification_preferences (user_id, in_app, email, sms, push, voice_calls, sound_alerts, quiet_hours_start, quiet_hours_end, marketing_consent, updated_at)
       VALUES ($1, COALESCE($2, TRUE), COALESCE($3, TRUE), COALESCE($4, FALSE), COALESCE($5, TRUE), COALESCE($6, TRUE), COALESCE($7, TRUE), $8, $9, COALESCE($10, FALSE), NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         in_app = COALESCE($2, notification_preferences.in_app), email = COALESCE($3, notification_preferences.email),
         sms = COALESCE($4, notification_preferences.sms), push = COALESCE($5, notification_preferences.push),
         voice_calls = COALESCE($6, notification_preferences.voice_calls), sound_alerts = COALESCE($7, notification_preferences.sound_alerts),
         quiet_hours_start = $8, quiet_hours_end = $9,
         marketing_consent = COALESCE($10, notification_preferences.marketing_consent), updated_at = NOW()
       RETURNING *;`,
      [req.user!.id, p.in_app, p.email, p.sms, p.push, p.voice_calls, p.sound_alerts, p.quiet_hours_start || null, p.quiet_hours_end || null, p.marketing_consent]
    );
    // Telephone job-alert consent mirrors the worker voice opt-in/opt-out
    if (p.voice_calls !== undefined && req.user!.role === 'WORKER') {
      await query(`UPDATE workers SET voice_job_alerts = $1, consent_status = $2, consent_timestamp = NOW() WHERE user_id = $3;`, [
        p.voice_calls, p.voice_calls ? 'OPTED_IN' : 'OPTED_OUT', req.user!.id,
      ]);
    }
    await AuditService.log('CONSENT_UPDATED', req.user!.id, req.user!.id, p);
    res.json(r.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Device tokens for Web Push / future FCM Android app
router.post('/devices', async (req: AuthRequest, res, next) => {
  try {
    const body = z.object({ platform: z.enum(['WEB_PUSH', 'FCM_ANDROID', 'APNS_IOS']), token: z.string().min(10).max(4096) }).parse(req.body);
    await query(
      `INSERT INTO device_tokens (user_id, platform, token) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, token) DO UPDATE SET last_seen_at = NOW();`,
      [req.user!.id, body.platform, body.token]
    );
    res.status(201).json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
