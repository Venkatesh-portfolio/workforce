import { Router } from 'express';
import { query } from '../config/db';
import { authenticate, AuthRequest, isStaff, requireRole } from '../middleware/auth';
import { DispatchService } from '../services/DispatchService';

const router = Router();
router.use(authenticate);

async function canManage(req: AuthRequest, jobId: string) {
  if (isStaff(req.user!.role)) return true;
  const r = await query('SELECT employer_id FROM jobs WHERE id = $1;', [jobId]);
  return r.rows[0]?.employer_id === req.user!.id;
}

// Manually trigger a dispatch round for a job (employer owner or admin)
router.post('/jobs/:id', requireRole('EMPLOYER', 'ADMIN'), async (req: AuthRequest, res) => {
  try {
    if (!(await canManage(req, req.params.id))) {
      res.status(403).json({ error: 'Not authorized for this job.' });
      return;
    }
    res.json(await DispatchService.dispatchJob(req.params.id));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/jobs/:id', requireRole('EMPLOYER', 'ADMIN'), async (req: AuthRequest, res) => {
  try {
    if (!(await canManage(req, req.params.id))) {
      res.status(403).json({ error: 'Not authorized for this job.' });
      return;
    }
    res.json(await DispatchService.getJobDispatchStatus(req.params.id));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Worker: currently pending (live) offers with full job details for the alert UI
router.get('/my-live-offers', requireRole('WORKER'), async (req: AuthRequest, res) => {
  const r = await query(
    `SELECT o.id AS offer_id, o.job_id, o.wage, o.expiry, o.source, j.title AS job_title, j.date, j.start_time, j.end_time,
            j.workers_needed, j.payment_frequency, e.business_name AS employer_name, l.name AS location_name,
            COALESCE((SELECT json_agg(s.name) FROM job_requirements jr JOIN skills s ON s.id = jr.skill_id WHERE jr.job_id = j.id), '[]') AS skills
     FROM job_offers o JOIN jobs j ON j.id = o.job_id JOIN employers e ON e.user_id = o.employer_id
     LEFT JOIN locations l ON l.id = j.location_id
     WHERE o.worker_id = $1 AND o.status = 'PENDING' AND o.expiry > NOW() ORDER BY o.expiry ASC;`,
    [req.user!.id]
  );
  res.json(r.rows);
});

export default router;
