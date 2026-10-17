import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { RatingService } from '../services/RatingService';

const router = Router();

// Submit a rating
router.post('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const { ratee_id, booking_id, score, feedback } = req.body;
    const rating = await RatingService.submitRating({
      rater_id: req.user!.id,
      ratee_id,
      booking_id,
      score: parseInt(score, 10),
      feedback,
    });
    res.status(201).json(rating);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get ratings for a user
router.get('/user/:userId', async (req, res) => {
  try {
    const result = await RatingService.getRatingsForUser(req.params.userId);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
