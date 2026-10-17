import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

// Routes
import adminRoutes from './routes/admin.routes';
import authRoutes from './routes/auth.routes';
import bookingRoutes from './routes/booking.routes';
import disputeRoutes from './routes/dispute.routes';
import employerRoutes from './routes/employer.routes';
import ivrRoutes from './routes/ivr.routes';
import jobRoutes from './routes/job.routes';
import matchRoutes from './routes/match.routes';
import metaRoutes from './routes/meta.routes';
import notificationRoutes from './routes/notification.routes';
import offerRoutes from './routes/offer.routes';
import paymentRoutes from './routes/payment.routes';
import ratingRoutes from './routes/rating.routes';
import trustRoutes from './routes/trust.routes';
import workerRoutes from './routes/worker.routes';
import aiRoutes from './routes/ai.routes';
import agreementRoutes from './routes/agreement.routes';
import recoveryRoutes from './routes/recovery.routes';
import membershipRoutes from './routes/membership.routes';
import telephoneRoutes from './telephone/routes/telephone.routes';

export const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'WORKFORCE API',
    timestamp: new Date().toISOString(),
  });
});

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/employers', employerRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/trust', trustRoutes);
app.use('/api/disputes', disputeRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/agreements', agreementRoutes);
app.use('/api/recovery', recoveryRoutes);
app.use('/api/memberships', membershipRoutes);
app.use('/api/ivr', ivrRoutes);
app.use('/api/telephone', telephoneRoutes);
app.use('/api/admin', adminRoutes);

// Global safe error handling middleware (Never expose raw internal SQL or stack traces)
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('[WORKFORCE Server Error]', {
    method: req.method,
    path: req.path,
    timestamp: new Date().toISOString(),
    error: err.message || err,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });

  if (err instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: err.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }))
    });
  }

  const statusCode = err.status || err.statusCode || 500;
  const message =
    statusCode === 500
      ? 'An unexpected internal error occurred. Please try again later.'
      : err.message || 'Request failed.';

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});
