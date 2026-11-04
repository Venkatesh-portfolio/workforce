import { Router } from 'express';
import { query, withTransaction } from '../config/db';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { AuditService } from '../services/AuditService';
import { NotificationService } from '../services/NotificationService';
import { SettingsService } from '../services/SettingsService';

const router = Router();
router.use(authenticate);

// Worker records attendance events on their own booking
router.post('/bookings/:id/:event', requireRole('WORKER', 'EMPLOYER'), async (req: AuthRequest, res, next) => {
  if (req.params.event === 'cancel') return next();
  if (req.user!.role !== 'WORKER') {
    res.status(403).json({ error: 'Only the booked worker can record attendance.' });
    return;
  }
  const map: Record<string, string> = { 'check-in': 'CHECK_IN', 'check-out': 'CHECK_OUT', 'confirm-complete': 'WORKER_CONFIRMED_COMPLETE' };
  const event = map[req.params.event];
  if (!event) {
    res.status(404).json({ error: 'Unknown attendance event.' });
    return;
  }
  const b = await query('SELECT b.*, j.title FROM bookings b JOIN jobs j ON j.id = b.job_id WHERE b.id = $1;', [req.params.id]).catch(() => null);
  const booking = b?.rows[0];
  if (!booking || booking.worker_id !== req.user!.id) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  if (!['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(booking.status)) {
    res.status(400).json({ error: `Cannot record attendance for a ${booking.status} booking.` });
    return;
  }
  const r = await query(
    `INSERT INTO attendance (booking_id, worker_id, event, recorded_by) VALUES ($1, $2, $3, $2)
     ON CONFLICT (booking_id, event) DO NOTHING RETURNING *;`,
    [booking.id, req.user!.id, event]
  );
  if (event === 'CHECK_IN' && booking.status === 'CONFIRMED') {
    await query(`UPDATE bookings SET status = 'ACTIVE', started_at = NOW() WHERE id = $1;`, [booking.id]);
    await query(`UPDATE workers SET availability_status = 'WORKING' WHERE user_id = $1;`, [req.user!.id]);
  }
  if (r.rowCount) {
    await NotificationService.create(booking.employer_id, 'ATTENDANCE', `Worker recorded ${event.replace(/_/g, ' ').toLowerCase()} for "${booking.title}".`, booking.id);
  }
  res.json({ success: true, event, duplicate: !r.rowCount });
});

router.get('/bookings/:id', async (req: AuthRequest, res) => {
  const b = await query('SELECT worker_id, employer_id FROM bookings WHERE id = $1;', [req.params.id]).catch(() => null);
  const booking = b?.rows[0];
  if (!booking || (booking.worker_id !== req.user!.id && booking.employer_id !== req.user!.id && !['ADMIN', 'SUPER_ADMIN'].includes(req.user!.role))) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  const r = await query('SELECT event, created_at FROM attendance WHERE booking_id = $1 ORDER BY created_at;', [req.params.id]);
  res.json(r.rows);
});

// Booking cancellation (worker or employer) with policy enforcement
router.post('/bookings/:id/cancel', requireRole('WORKER', 'EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const policy = await SettingsService.get('policies');
    const result = await withTransaction(async (c) => {
      const b = await c.query(
        `SELECT b.*, j.title, j.date, j.start_time FROM bookings b JOIN jobs j ON j.id = b.job_id WHERE b.id = $1 FOR UPDATE OF b;`,
        [req.params.id]
      );
      const booking = b.rows[0];
      const uid = req.user!.id;
      if (!booking || (booking.worker_id !== uid && booking.employer_id !== uid)) throw Object.assign(new Error('Booking not found.'), { status: 404 });
      if (booking.status !== 'CONFIRMED') throw new Error(`Only confirmed bookings can be cancelled (current: ${booking.status}).`);
      const start = new Date(`${new Date(booking.date).toISOString().slice(0, 10)}T${booking.start_time}`);
      const hoursLeft = (start.getTime() - Date.now()) / 3600_000;
      const byWorker = booking.worker_id === uid;
      const late = byWorker && hoursLeft < policy.worker_cancellation_window_hours;

      await c.query(`UPDATE bookings SET status = 'CANCELLED' WHERE id = $1;`, [booking.id]);
      await c.query(
        `UPDATE jobs SET workers_confirmed = GREATEST(workers_confirmed - 1, 0),
           status = CASE WHEN status IN ('FILLED','PARTIALLY_FILLED') THEN (CASE WHEN workers_confirmed - 1 <= 0 THEN 'OPEN' ELSE 'PARTIALLY_FILLED' END) ELSE status END,
           updated_at = NOW() WHERE id = $1;`,
        [booking.job_id]
      );
      if (byWorker) await c.query('UPDATE workers SET cancellation_count = cancellation_count + 1 WHERE user_id = $1;', [uid]);
      else await c.query('UPDATE employers SET cancellation_count = cancellation_count + 1 WHERE user_id = $1;', [uid]);
      return { booking, byWorker, late };
    });
    const other = result.byWorker ? result.booking.employer_id : result.booking.worker_id;
    await NotificationService.create(other, 'BOOKING_CANCELLED', `Booking for "${result.booking.title}" was cancelled by the ${result.byWorker ? 'worker' : 'employer'}.`, result.booking.id);
    await AuditService.log('BOOKING_CANCELLED', req.user!.id, result.booking.id, { by: req.user!.role, late: result.late, reason: String(req.body.reason || '').slice(0, 300) });
    res.json({ success: true, late_cancellation: result.late, message: result.late ? 'Cancelled. This was a late cancellation and is recorded on your trust profile.' : 'Booking cancelled.' });
  } catch (err: any) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

export default router;
