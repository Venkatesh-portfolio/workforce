import { Router } from 'express';
import { pool, query } from '../config/db';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { realtimeStatus } from '../realtime/socket';
import { AuditService } from '../services/AuditService';
import { DispatchService } from '../services/DispatchService';
import { SettingsService } from '../services/SettingsService';
import { SmsService } from '../services/SmsService';
import { TelephoneService } from '../telephone/services/TelephoneService';

const router = Router();
router.use(authenticate, requireRole('SUPER_ADMIN'));

const one = async (sql: string, params: any[] = []) => (await query(sql, params)).rows[0];

// Business overview — every number is computed live from stored records.
router.get('/overview', async (_req, res) => {
  const users = await one(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE role = 'WORKER')::int AS workers,
      COUNT(*) FILTER (WHERE role = 'EMPLOYER')::int AS employers,
      COUNT(*) FILTER (WHERE status = 'SUSPENDED')::int AS suspended FROM users;`);
  const jobs = await one(`SELECT COUNT(*) FILTER (WHERE status IN ('OPEN','PARTIALLY_FILLED'))::int AS active,
      COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
      COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled, COUNT(*)::int AS total FROM jobs;`);
  const bookings = await one(`SELECT COUNT(*) FILTER (WHERE status IN ('CONFIRMED','ACTIVE'))::int AS confirmed,
      COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
      COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled, COUNT(*)::int AS total FROM bookings;`);
  const offers = await one(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'ACCEPTED')::int AS accepted FROM job_offers;`);
  const matches = await one(`SELECT COUNT(*) FILTER (WHERE total_score >= 70)::int AS strong FROM matches;`);
  const repeat = await one(`SELECT COUNT(*)::int AS n FROM (SELECT employer_id FROM jobs GROUP BY employer_id HAVING COUNT(*) > 1) x;`);
  const revenue = await one(`SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'COMPLETED'), 0)::numeric AS recorded_payments,
      COUNT(*) FILTER (WHERE method LIKE 'DEMO%')::int AS demo_records, COUNT(*)::int AS total_records FROM payments;`);
  const memberships = await one(`SELECT COUNT(*) FILTER (WHERE tier = 'PRO_EMPLOYER' AND status = 'ACTIVE')::int AS pro_active FROM memberships;`).catch(() => ({ pro_active: 0 }));
  res.json({
    users, jobs, bookings, offers, successful_matches: offers.accepted, strong_matches: matches.strong,
    repeat_employers: repeat.n, revenue: { ...revenue, note: 'Payment records are DEMO unless a live gateway is configured. No real platform revenue has been collected.' },
    memberships,
    booking_conversion_pct: offers.total ? Math.round((offers.accepted / offers.total) * 100) : 0,
  });
});

router.get('/operations', async (_req, res) => {
  const t0 = Date.now();
  let db: any = { status: 'down' };
  try {
    await query('SELECT 1');
    db = { status: 'up', latency_ms: Date.now() - t0, pool_total: pool.totalCount, pool_idle: pool.idleCount, pool_waiting: pool.waitingCount };
  } catch (e: any) {
    db = { status: 'down', error: e.message };
  }
  const queue = await one(`SELECT COUNT(*) FILTER (WHERE status = 'QUEUED')::int AS queued,
      COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed, COUNT(*) FILTER (WHERE status = 'CALLING')::int AS calling FROM voice_call_queue;`);
  const offersPending = await one(`SELECT COUNT(*)::int AS n FROM job_offers WHERE status = 'PENDING';`);
  const calls = await one(`SELECT COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed, COUNT(*)::int AS total FROM telephone_calls;`);
  const notif = await one(`SELECT COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours')::int AS last_24h FROM notifications;`);
  const errors = await query(`SELECT event_type, COUNT(*)::int AS n FROM audit_logs WHERE event_type LIKE '%FAIL%' AND timestamp > NOW() - INTERVAL '24 hours' GROUP BY event_type;`);
  res.json({
    api: { status: 'up', uptime_seconds: Math.round(process.uptime()), node: process.version, memory_mb: Math.round(process.memoryUsage().rss / 1048576) },
    database: db,
    dispatch: { ...DispatchService.status(), pending_offers: offersPending.n },
    voice_queue: queue,
    realtime: realtimeStatus(),
    notifications: { in_app_last_24h: notif.last_24h, sms_provider: SmsService.provider(), sms_available: SmsService.isAvailable(), email: process.env.EMAIL_PROVIDER || 'NOT_CONFIGURED', web_push: process.env.VAPID_PUBLIC_KEY ? 'CONFIGURED' : 'NOT_CONFIGURED', fcm: process.env.FCM_SERVER_KEY ? 'CONFIGURED' : 'NOT_CONFIGURED' },
    telephony: { ...TelephoneService.getProviderStatus(), failed_calls: calls.failed, total_calls: calls.total },
    ai: { provider: process.env.GEMINI_API_KEY ? 'GEMINI' : 'RULE_BASED_FALLBACK' },
    payments: { gateway: process.env.PAYMENT_GATEWAY || 'demo', live: process.env.PAYMENT_GATEWAY === 'razorpay' && !!process.env.RAZORPAY_KEY_SECRET },
    failures_last_24h: errors.rows,
  });
});

router.get('/analytics', async (req, res) => {
  const period = ['day', 'week', 'month'].includes(String(req.query.period)) ? String(req.query.period) : 'day';
  const trend = await query(
    `SELECT to_char(date_trunc($1, d), 'YYYY-MM-DD') AS bucket,
        (SELECT COUNT(*) FROM users WHERE date_trunc($1, created_at) = date_trunc($1, d))::int AS new_users,
        (SELECT COUNT(*) FROM jobs WHERE date_trunc($1, created_at) = date_trunc($1, d))::int AS jobs_posted,
        (SELECT COUNT(*) FROM bookings WHERE date_trunc($1, created_at) = date_trunc($1, d))::int AS bookings
     FROM generate_series(NOW() - ($2 || ' days')::interval, NOW(), ('1 ' || $1)::interval) d ORDER BY bucket;`,
    [period, period === 'day' ? '13' : period === 'week' ? '84' : '365']
  );
  const byLocation = await query(
    `SELECT COALESCE(l.name, 'Unspecified') AS location, COUNT(j.id)::int AS jobs,
        COALESCE(SUM(j.workers_confirmed), 0)::int AS filled_positions, COALESCE(SUM(j.workers_needed), 0)::int AS positions
     FROM jobs j LEFT JOIN locations l ON l.id = j.location_id GROUP BY l.name ORDER BY jobs DESC LIMIT 20;`
  );
  const bySkill = await query(
    `SELECT s.name AS skill, COUNT(DISTINCT jr.job_id)::int AS demand_jobs, COUNT(DISTINCT ws.worker_id)::int AS supply_workers
     FROM skills s LEFT JOIN job_requirements jr ON jr.skill_id = s.id LEFT JOIN worker_skills ws ON ws.skill_id = s.id
     GROUP BY s.name ORDER BY demand_jobs DESC LIMIT 20;`
  );
  const activation = await one(
    `SELECT COUNT(*)::int AS workers, COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM bookings b WHERE b.worker_id = w.user_id))::int AS activated FROM workers w;`
  );
  const retention = await one(
    `SELECT COUNT(DISTINCT employer_id)::int AS employers_with_jobs,
        COUNT(DISTINCT employer_id) FILTER (WHERE created_at > NOW() - INTERVAL '30 days')::int AS active_last_30d FROM jobs;`
  );
  res.json({ period, trend: trend.rows, by_location: byLocation.rows, by_skill: bySkill.rows, worker_activation: activation, employer_retention: retention });
});

router.get('/settings', async (_req, res) => {
  res.json(await SettingsService.getAll());
});

router.put('/settings/:key', async (req: AuthRequest, res) => {
  try {
    res.json(await SettingsService.set(req.params.key, req.body.value, req.user!.id));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Staff role management (only SUPER_ADMIN may grant ADMIN / RECRUITMENT_PARTNER)
router.put('/users/:id/role', async (req: AuthRequest, res) => {
  const role = String(req.body.role);
  if (!['ADMIN', 'RECRUITMENT_PARTNER', 'EMPLOYER'].includes(role)) {
    res.status(400).json({ error: 'Role can be set to ADMIN, RECRUITMENT_PARTNER or EMPLOYER only.' });
    return;
  }
  if (req.params.id === req.user!.id) {
    res.status(400).json({ error: 'You cannot change your own role.' });
    return;
  }
  const r = await query(`UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2 AND role <> 'SUPER_ADMIN' AND role <> 'WORKER' RETURNING id, email, role;`, [role, req.params.id]);
  if (!r.rowCount) {
    res.status(404).json({ error: 'User not found or role cannot be changed.' });
    return;
  }
  await AuditService.log('USER_ROLE_CHANGED', req.user!.id, req.params.id, { role });
  res.json(r.rows[0]);
});

export default router;
