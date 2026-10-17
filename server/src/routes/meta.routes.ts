import { Router } from 'express';
import { query } from '../config/db';

const router = Router();

// Get all skills grouped by category
router.get('/skills', async (req, res) => {
  try {
    const result = await query(`SELECT * FROM skills ORDER BY category, name;`);
    res.json(result.rows);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get all locations
router.get('/locations', async (req, res) => {
  try {
    const result = await query(`SELECT * FROM locations ORDER BY name;`);
    res.json(result.rows);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
