import { Router } from 'express';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { AIJobParser } from '../services/AIJobParser';
import { JobService } from '../services/JobService';
import { DispatchService } from '../services/DispatchService';
import { SettingsService } from '../services/SettingsService';
import { JobDescriptionService } from '../services/JobDescriptionService';

const router = Router();

// Natural Language / AI Job Parser endpoint
router.post('/parse-nl', authenticate, requireRole('EMPLOYER'), async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'Text prompt is required.' });
      return;
    }
    const parsed = await AIJobParser.parse(prompt);
    res.json(parsed);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// AI-assisted job description writer (configured AI provider or labelled template fallback)
router.post('/generate-description', authenticate, requireRole('EMPLOYER'), async (req, res) => {
  try {
    res.json(await JobDescriptionService.generate(req.body || {}));
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Create Job
router.post('/', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const employerId = req.user!.id;
    const job = await JobService.createJob(employerId, req.body);
    // Trigger the dispatch engine (matching → offers → realtime alerts) unless the employer opted out
    const cfg = await SettingsService.get('dispatch');
    let dispatch: any = null;
    if (cfg.auto_dispatch && req.body.auto_dispatch !== false) {
      dispatch = await DispatchService.dispatchJob(job.id).catch((e) => ({ dispatched: 0, reason: e.message }));
    }
    res.status(201).json({ ...job, dispatch });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get all jobs with filters
router.get('/', async (req, res) => {
  try {
    const filters = {
      category: req.query.category as string,
      location_id: req.query.location_id as string,
      skill_id: req.query.skill_id as string,
      min_wage: req.query.min_wage ? parseFloat(req.query.min_wage as string) : undefined,
      date: req.query.date as string,
      status: req.query.status as string,
      employer_id: req.query.employer_id as string,
    };
    const jobs = await JobService.getJobs(filters);
    res.json(jobs);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get current employer's jobs
router.get('/my-jobs', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const jobs = await JobService.getJobs({ employer_id: req.user!.id, status: undefined });
    res.json(jobs);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get single job details
router.get('/:id', async (req, res) => {
  try {
    const job = await JobService.getJobById(req.params.id);
    res.json(job);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

// Edit/Update job
router.put('/:id', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const updated = await JobService.updateJob(req.params.id, req.user!.id, req.body);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Cancel job
router.post('/:id/cancel', authenticate, requireRole('EMPLOYER'), async (req: AuthRequest, res) => {
  try {
    const result = await JobService.cancelJob(req.params.id, req.user!.id);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
