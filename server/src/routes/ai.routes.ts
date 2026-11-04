import { Router } from 'express';
import { query } from '../config/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { AIAssistantService } from '../services/AIAssistantService';

const router = Router();

/**
 * POST /api/ai/assistant/chat
 * Multi-turn conversational voice & text endpoint
 */
router.post('/assistant/chat', authenticate, async (req: AuthRequest, res) => {
  try {
    const { message, language, contextState } = req.body;
    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const response = await AIAssistantService.handleConversation({
      userId: req.user!.id,
      role: (req.user!.role === 'SUPER_ADMIN' ? 'ADMIN' : req.user!.role) as any,
      message,
      language: language || 'en',
      contextState,
    });

    res.json(response);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/ai/workflows
 * Retrieves AI agent action logs for the authenticated user or admin
 */
router.get('/workflows', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const role = req.user!.role;

    let sql = `SELECT * FROM ai_workflow_logs`;
    const params: any[] = [];

    if (role !== 'ADMIN') {
      sql += ` WHERE user_id = $1`;
      params.push(userId);
    }
    sql += ` ORDER BY created_at DESC LIMIT 50;`;

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
