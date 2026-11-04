import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { authenticate, AuthRequest, isStaff, requireRole } from '../middleware/auth';
import { AuditService } from '../services/AuditService';
import { NotificationService } from '../services/NotificationService';

const router = Router();
router.use(authenticate);

const CATEGORIES = ['ACCOUNT', 'JOBS', 'BOOKINGS', 'PAYMENTS', 'VERIFICATION', 'TELEPHONE', 'COMPLAINT', 'TECHNICAL', 'OTHER'] as const;
const createSchema = z.object({
  category: z.enum(CATEGORIES),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(5000),
  related_booking_id: z.string().uuid().optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
});

router.post('/tickets', async (req: AuthRequest, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    if (body.related_booking_id) {
      const b = await query('SELECT 1 FROM bookings WHERE id = $1 AND (worker_id = $2 OR employer_id = $2);', [body.related_booking_id, req.user!.id]);
      if (!b.rowCount) {
        res.status(403).json({ error: 'You can only reference your own bookings.' });
        return;
      }
    }
    const r = await query(
      `INSERT INTO support_tickets (user_id, category, subject, description, related_booking_id, priority)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *;`,
      [req.user!.id, body.category, body.subject, body.description, body.related_booking_id || null, body.priority || 'NORMAL']
    );
    await AuditService.log('SUPPORT_TICKET_CREATED', req.user!.id, r.rows[0].id, { category: body.category });
    res.status(201).json(r.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.get('/tickets', async (req: AuthRequest, res) => {
  const staff = isStaff(req.user!.role);
  const params: any[] = [];
  let where = 'WHERE 1=1';
  if (!staff) {
    params.push(req.user!.id);
    where += ` AND t.user_id = $${params.length}`;
  }
  if (req.query.status) {
    params.push(String(req.query.status));
    where += ` AND t.status = $${params.length}`;
  }
  const r = await query(
    `SELECT t.*, u.email AS user_email, u.role AS user_role,
            (SELECT COUNT(*)::int FROM support_ticket_messages m WHERE m.ticket_id = t.id) AS message_count
     FROM support_tickets t JOIN users u ON u.id = t.user_id ${where}
     ORDER BY t.created_at DESC LIMIT 200;`,
    params
  );
  res.json(r.rows);
});

router.get('/tickets/:id', async (req: AuthRequest, res) => {
  const t = await query('SELECT * FROM support_tickets WHERE id = $1;', [req.params.id]).catch(() => null);
  const ticket = t?.rows[0];
  if (!ticket || (!isStaff(req.user!.role) && ticket.user_id !== req.user!.id)) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  const m = await query('SELECT id, is_staff, message, created_at FROM support_ticket_messages WHERE ticket_id = $1 ORDER BY created_at ASC;', [ticket.id]);
  res.json({ ...ticket, messages: m.rows });
});

router.post('/tickets/:id/messages', async (req: AuthRequest, res, next) => {
  try {
    const message = z.string().trim().min(1).max(5000).parse(req.body.message);
    const t = await query('SELECT * FROM support_tickets WHERE id = $1;', [req.params.id]);
    const ticket = t.rows[0];
    const staff = isStaff(req.user!.role);
    if (!ticket || (!staff && ticket.user_id !== req.user!.id)) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const r = await query(
      'INSERT INTO support_ticket_messages (ticket_id, author_id, is_staff, message) VALUES ($1, $2, $3, $4) RETURNING id, is_staff, message, created_at;',
      [ticket.id, req.user!.id, staff, message]
    );
    await query(`UPDATE support_tickets SET updated_at = NOW(), status = CASE WHEN $2 AND status = 'OPEN' THEN 'IN_PROGRESS' ELSE status END WHERE id = $1;`, [ticket.id, staff]);
    if (staff) await NotificationService.create(ticket.user_id, 'SUPPORT_REPLY', `Support replied to your ticket "${ticket.subject}".`, ticket.id);
    res.status(201).json(r.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/tickets/:id/status', requireRole('ADMIN'), async (req: AuthRequest, res, next) => {
  try {
    const status = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).parse(req.body.status);
    const r = await query('UPDATE support_tickets SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *;', [status, req.params.id]);
    if (!r.rowCount) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    await AuditService.log('SUPPORT_TICKET_STATUS', req.user!.id, req.params.id, { status });
    await NotificationService.create(r.rows[0].user_id, 'SUPPORT_STATUS', `Your ticket "${r.rows[0].subject}" is now ${status}.`, r.rows[0].id);
    res.json(r.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.get('/analytics', requireRole('ADMIN'), async (_req, res) => {
  const r = await query(
    `SELECT category, status, COUNT(*)::int AS n FROM support_tickets GROUP BY category, status ORDER BY category;`
  );
  res.json(r.rows);
});

export default router;
