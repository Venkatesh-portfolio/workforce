import { Router } from 'express';
import { query } from '../config/db';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { AuditService } from '../services/AuditService';

const router = Router();

// Get employer profile
router.get('/:id', async (req, res) => {
  try {
    const eRes = await query(
      `SELECT e.*, l.name as location_name, u.email, u.phone
       FROM employers e
       JOIN users u ON e.user_id = u.id
       LEFT JOIN locations l ON e.location_id = l.id
       WHERE e.user_id = $1;`,
      [req.params.id]
    );
    if (eRes.rowCount === 0) {
      res.status(404).json({ error: 'Employer not found.' });
      return;
    }
    res.json(eRes.rows[0]);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Update own profile
router.put('/me', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const { business_name, contact_name, category, description, location_id } = req.body;

    await query(
      `UPDATE employers
       SET business_name = COALESCE($1, business_name),
           contact_name = COALESCE($2, contact_name),
           category = COALESCE($3, category),
           description = COALESCE($4, description),
           location_id = COALESCE($5, location_id)
       WHERE user_id = $6;`,
      [business_name, contact_name, category, description, location_id, userId]
    );

    await AuditService.log('PROFILE_UPDATED', userId, userId, {
      business_name,
      contact_name,
    });

    res.json({ success: true, message: 'Profile updated successfully.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
