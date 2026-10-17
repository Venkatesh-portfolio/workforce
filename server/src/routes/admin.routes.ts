import { Router } from 'express';
import { query } from '../config/db';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { AuditService } from '../services/AuditService';
import { DisputeService } from '../services/DisputeService';
import { NotificationService } from '../services/NotificationService';

const router = Router();

// Require ADMIN role for all endpoints in this router
router.use(authenticate, requireRole('ADMIN'));

// 1. Live Database Analytics & KPIs
router.get('/metrics', async (req, res) => {
  try {
    const [
      workersCount,
      availWorkersCount,
      employersCount,
      openJobsCount,
      activeJobsCount,
      completedJobsCount,
      matchesCount,
      bookingsCount,
      paymentsCount,
      openDisputesCount,
    ] = await Promise.all([
      query('SELECT COUNT(*)::int as count FROM workers;'),
      query("SELECT COUNT(*)::int as count FROM workers WHERE availability_status = 'AVAILABLE';"),
      query('SELECT COUNT(*)::int as count FROM employers;'),
      query("SELECT COUNT(*)::int as count FROM jobs WHERE status = 'OPEN';"),
      query("SELECT COUNT(*)::int as count FROM jobs WHERE status = 'ACTIVE';"),
      query("SELECT COUNT(*)::int as count FROM jobs WHERE status = 'COMPLETED';"),
      query('SELECT COUNT(*)::int as count FROM matches;'),
      query('SELECT COUNT(*)::int as count FROM bookings;'),
      query('SELECT COUNT(*)::int as count, COALESCE(SUM(amount), 0)::float as total_amount FROM payments;'),
      query("SELECT COUNT(*)::int as count FROM disputes WHERE status = 'OPEN';"),
    ]);

    // Categories Breakdown
    const catRes = await query(`
      SELECT category, COUNT(*)::int as count
      FROM jobs
      GROUP BY category
      ORDER BY count DESC;
    `);

    // Worker Availability Breakdown
    const availRes = await query(`
      SELECT availability_status, COUNT(*)::int as count
      FROM workers
      GROUP BY availability_status;
    `);

    // Match Score Distribution
    const matchDistRes = await query(`
      SELECT
        COUNT(CASE WHEN total_score < 50 THEN 1 END)::int as under_50,
        COUNT(CASE WHEN total_score >= 50 AND total_score < 75 THEN 1 END)::int as score_50_75,
        COUNT(CASE WHEN total_score >= 75 AND total_score < 90 THEN 1 END)::int as score_75_90,
        COUNT(CASE WHEN total_score >= 90 THEN 1 END)::int as score_90_plus
      FROM matches;
    `);

    // Completion Rate Calculation
    const totalBookings = bookingsCount.rows[0].count || 0;
    const completedBookings = completedJobsCount.rows[0].count || 0;
    const completionRate =
      totalBookings > 0 ? Math.round((completedBookings / totalBookings) * 100) : 100;

    res.json({
      cards: {
        total_workers: workersCount.rows[0].count,
        available_workers: availWorkersCount.rows[0].count,
        total_employers: employersCount.rows[0].count,
        open_jobs: openJobsCount.rows[0].count,
        active_jobs: activeJobsCount.rows[0].count,
        completed_jobs: completedJobsCount.rows[0].count,
        total_matches: matchesCount.rows[0].count,
        total_bookings: totalBookings,
        total_payments_count: paymentsCount.rows[0].count,
        total_payments_amount: paymentsCount.rows[0].total_amount,
        open_disputes: openDisputesCount.rows[0].count,
        completion_rate: completionRate,
      },
      charts: {
        jobs_by_category: catRes.rows,
        worker_availability: availRes.rows,
        match_distribution: matchDistRes.rows[0],
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Manage Users (List, Filter, Suspend/Activate)
router.get('/users', async (req, res) => {
  try {
    const { role, status, search } = req.query;
    let sql = `
      SELECT u.id, u.email, u.phone, u.role, u.status, u.created_at, u.last_login,
             COALESCE(w.name, e.business_name, u.email) as display_name,
             COALESCE(w.verification_status, e.verification_status, 'NOT_APPLICABLE') as verification_status
      FROM users u
      LEFT JOIN workers w ON u.id = w.user_id
      LEFT JOIN employers e ON u.id = e.user_id
      WHERE 1=1
    `;
    const params: any[] = [];
    let pIdx = 1;

    if (role) {
      sql += ` AND u.role = $${pIdx++}`;
      params.push(role);
    }

    if (status) {
      sql += ` AND u.status = $${pIdx++}`;
      params.push(status);
    }

    if (search) {
      sql += ` AND (u.email ILIKE $${pIdx} OR u.phone ILIKE $${pIdx} OR w.name ILIKE $${pIdx} OR e.business_name ILIKE $${pIdx})`;
      params.push(`%${search}%`);
      pIdx++;
    }

    sql += ` ORDER BY u.created_at DESC LIMIT 100;`;
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Update user status (ACTIVE / SUSPENDED)
router.put('/users/:id/status', async (req: AuthRequest, res) => {
  try {
    const { status } = req.body;
    if (!['ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION'].includes(status)) {
      res.status(400).json({ error: 'Invalid user status.' });
      return;
    }

    await query(`UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2;`, [
      status,
      req.params.id,
    ]);

    await AuditService.log('USER_STATUS_CHANGED', req.user!.id, req.params.id, {
      new_status: status,
    });

    res.json({ success: true, message: `User status updated to ${status}.` });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 3. Verification Management (Approve/Reject Worker or Employer verification)
router.get('/pending-verifications', async (req, res) => {
  try {
    const workers = await query(`
      SELECT w.user_id, w.name, 'WORKER' as role, w.verification_status, u.email, u.phone, u.created_at
      FROM workers w
      JOIN users u ON w.user_id = u.id
      WHERE w.verification_status = 'PENDING';
    `);

    const employers = await query(`
      SELECT e.user_id, e.business_name as name, 'EMPLOYER' as role, e.verification_status, u.email, u.phone, u.created_at
      FROM employers e
      JOIN users u ON e.user_id = u.id
      WHERE e.verification_status = 'PENDING';
    `);

    res.json([...workers.rows, ...employers.rows]);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/verify/:userId', async (req: AuthRequest, res) => {
  try {
    const { status } = req.body; // 'VERIFIED' or 'REJECTED'
    if (!['VERIFIED', 'REJECTED'].includes(status)) {
      res.status(400).json({ error: 'Status must be VERIFIED or REJECTED.' });
      return;
    }

    const uRes = await query('SELECT role FROM users WHERE id = $1;', [req.params.userId]);
    if (uRes.rowCount === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const role = uRes.rows[0].role;
    if (role === 'WORKER') {
      await query(`UPDATE workers SET verification_status = $1 WHERE user_id = $2;`, [
        status,
        req.params.userId,
      ]);
    } else if (role === 'EMPLOYER') {
      await query(`UPDATE employers SET verification_status = $1 WHERE user_id = $2;`, [
        status,
        req.params.userId,
      ]);
    }

    await NotificationService.create(
      req.params.userId,
      'VERIFICATION_UPDATE',
      `Your account verification has been ${status.toLowerCase()}.`,
      req.params.userId
    );

    await AuditService.log('VERIFICATION_STATUS_CHANGED', req.user!.id, req.params.userId, {
      status,
      role,
    });

    res.json({ success: true, message: `Verification status updated to ${status}.` });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 4. Disputes Management
router.get('/disputes', async (req, res) => {
  try {
    const disputes = await DisputeService.getDisputes();
    res.json(disputes);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 5. Audit Trail Inspection
router.get('/audit-logs', async (req, res) => {
  try {
    const logs = await AuditService.getLogs({
      eventType: req.query.event as string,
      userId: req.query.user_id as string,
      affectedId: req.query.affected_id as string,
      startDate: req.query.start_date as string,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
      offset: req.query.offset ? parseInt(req.query.offset as string, 10) : 0,
    });
    res.json(logs);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
