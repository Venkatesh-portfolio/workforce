import { Router } from 'express';
import { query, withTransaction } from '../config/db';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { AuditService } from '../services/AuditService';

const router = Router();

import { canAccessWorkerContact, extractViewerFromToken, maskEmail, maskPhone } from '../utils/privacy';

// Get worker profile (public or self with privacy masking)
router.get('/:id', async (req, res) => {
  try {
    const wRes = await query(
      `SELECT w.*, l.name as location_name, u.email, u.phone
       FROM workers w
       JOIN users u ON w.user_id = u.id
       LEFT JOIN locations l ON w.location_id = l.id
       WHERE w.user_id = $1;`,
      [req.params.id]
    );
    if (wRes.rowCount === 0) {
      res.status(404).json({ error: 'Worker not found.' });
      return;
    }

    const workerRow = wRes.rows[0];
    const viewer = extractViewerFromToken(req.headers.authorization);
    const hasFullAccess = await canAccessWorkerContact(req.params.id, viewer?.id, viewer?.role);

    // Protect personal contact information before confirmed booking
    const contactInfo = hasFullAccess
      ? { email: workerRow.email, phone: workerRow.phone, contact_unmasked: true }
      : { email: maskEmail(workerRow.email), phone: maskPhone(workerRow.phone), contact_unmasked: false };

    const skillsRes = await query(
      `SELECT s.id, s.name, s.category, ws.proficiency_level
       FROM worker_skills ws
       JOIN skills s ON ws.skill_id = s.id
       WHERE ws.worker_id = $1;`,
      [req.params.id]
    );

    res.json({
      ...workerRow,
      ...contactInfo,
      skills: skillsRes.rows,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Update own profile
router.put('/me', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const {
      name,
      photo_url,
      preferred_wage,
      wage_type,
      experience_years,
      location_id,
      languages,
      work_type,
      skill_ids,
    } = req.body;

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE workers
         SET name = COALESCE($1, name),
             photo_url = COALESCE($2, photo_url),
             preferred_wage = COALESCE($3, preferred_wage),
             wage_type = COALESCE($4, wage_type),
             experience_years = COALESCE($5, experience_years),
             location_id = COALESCE($6, location_id),
             languages = COALESCE($7, languages),
             work_type = COALESCE($8, work_type)
         WHERE user_id = $9;`,
        [
          name,
          photo_url,
          preferred_wage,
          wage_type,
          experience_years,
          location_id,
          languages,
          work_type,
          userId,
        ]
      );

      if (Array.isArray(skill_ids)) {
        await client.query(`DELETE FROM worker_skills WHERE worker_id = $1;`, [userId]);
        for (const sId of skill_ids) {
          await client.query(
            `INSERT INTO worker_skills (worker_id, skill_id, proficiency_level)
             VALUES ($1, $2, 'INTERMEDIATE')
             ON CONFLICT DO NOTHING;`,
            [userId, sId]
          );
        }
      }

      await AuditService.log('PROFILE_UPDATED', userId, userId, {
        name,
        preferred_wage,
        location_id,
      });
    });

    res.json({ success: true, message: 'Profile updated successfully.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Update availability status
router.put('/me/availability', authenticate, requireRole('WORKER'), async (req: AuthRequest, res) => {
  try {
    const { status } = req.body;
    if (!['AVAILABLE', 'UNAVAILABLE', 'OFFLINE'].includes(status)) {
      res.status(400).json({ error: 'Invalid availability status.' });
      return;
    }

    await query(`UPDATE workers SET availability_status = $1 WHERE user_id = $2;`, [
      status,
      req.user!.id,
    ]);

    await AuditService.log('AVAILABILITY_CHANGED', req.user!.id, req.user!.id, {
      availability_status: status,
    });

    res.json({ success: true, availability_status: status });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// List all workers (for employers searching)
router.get('/', authenticate, async (req, res) => {
  try {
    const { skill_id, location_id, min_exp, max_wage, availability } = req.query;

    let sql = `
      SELECT w.*, l.name as location_name, u.phone,
        COALESCE(ROUND(AVG(r.score), 1), 0)::float as rating,
        COUNT(DISTINCT r.id)::int as total_ratings,
        COUNT(DISTINCT wh.id)::int as completed_jobs,
        COALESCE(json_agg(DISTINCT jsonb_build_object('id', s.id, 'name', s.name)) FILTER (WHERE s.id IS NOT NULL), '[]') as skills
      FROM workers w
      JOIN users u ON w.user_id = u.id
      LEFT JOIN locations l ON w.location_id = l.id
      LEFT JOIN worker_skills ws ON w.user_id = ws.worker_id
      LEFT JOIN skills s ON ws.skill_id = s.id
      LEFT JOIN ratings r ON w.user_id = r.ratee_id
      LEFT JOIN work_history wh ON w.user_id = wh.worker_id AND wh.status = 'COMPLETED'
      WHERE u.status = 'ACTIVE'
    `;
    const params: any[] = [];
    let pIdx = 1;

    if (location_id) {
      sql += ` AND w.location_id = $${pIdx++}`;
      params.push(location_id);
    }

    if (availability) {
      sql += ` AND w.availability_status = $${pIdx++}`;
      params.push(availability);
    }

    if (min_exp) {
      sql += ` AND w.experience_years >= $${pIdx++}`;
      params.push(parseInt(min_exp as string, 10));
    }

    if (max_wage) {
      sql += ` AND w.preferred_wage <= $${pIdx++}`;
      params.push(parseFloat(max_wage as string));
    }

    if (skill_id) {
      sql += ` AND ws.skill_id = $${pIdx++}`;
      params.push(skill_id);
    }

    sql += ` GROUP BY w.user_id, l.name, u.phone ORDER BY w.verification_status = 'VERIFIED' DESC, rating DESC;`;

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
