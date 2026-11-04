import express, { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { query } from './config/db';
import { corsMiddleware, rateLimit, securityHeaders } from './middleware/security';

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
import dispatchRoutes from './routes/dispatch.routes';
import attendanceRoutes from './routes/attendance.routes';
import supportRoutes from './routes/support.routes';
import superAdminRoutes from './routes/superadmin.routes';
import preferenceRoutes from './routes/preferences.routes';

export const app = express();

app.set('trust proxy', parseInt(process.env.TRUST_PROXY_HOPS || '1', 10));
app.disable('x-powered-by');
app.use(securityHeaders());
app.use(corsMiddleware());
// Raw body kept for webhook signature verification (Razorpay)
app.use(express.json({ limit: '1mb', verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: false, limit: '256kb' })); // telephony webhooks
app.use('/api', rateLimit('api', parseInt(process.env.API_RATE_LIMIT || '600', 10), 60_000));

// Health checks
app.get('/api/health', async (_req, res) => {
  const t0 = Date.now();
  let database = 'up';
  try {
    await query('SELECT 1');
  } catch {
    database = 'down';
  }
  res.status(database === 'up' ? 200 : 503).json({
    status: database === 'up' ? 'ok' : 'degraded',
    service: 'WORKFORCE API',
    database,
    db_latency_ms: Date.now() - t0,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});
app.get('/api/health/live', (_req, res) => res.json({ status: 'ok' }));

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/categories', metaRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/employers', employerRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/dispatch', dispatchRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/reviews', ratingRoutes);
app.use('/api/trust', trustRoutes);
app.use('/api/disputes', disputeRoutes);
app.use('/api/complaints', disputeRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/preferences', preferenceRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/voice-agent', aiRoutes);
app.use('/api/agreements', agreementRoutes);
app.use('/api/recovery', recoveryRoutes);
app.use('/api/memberships', membershipRoutes);
app.use('/api/subscriptions', membershipRoutes);
app.use('/api/ivr', ivrRoutes);
app.use('/api/telephone', telephoneRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/superadmin', superAdminRoutes);

app.use('/api', (_req, res) => res.status(404).json({ success: false, error: 'API route not found.' }));

// Global safe error handling middleware (Never expose raw internal SQL or stack traces)
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  console.error('[WORKFORCE Server Error]', {
    method: req.method,
    path: req.path,
    timestamp: new Date().toISOString(),
    error: err.message || err,
  });

  if (err instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: err.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
    });
  }
  if (err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ success: false, error: 'Origin not allowed.' });
  }

  const statusCode = err.status || err.statusCode || 500;
  const message = statusCode === 500 ? 'An unexpected internal error occurred. Please try again later.' : err.message || 'Request failed.';
  res.status(statusCode).json({ success: false, error: message });
});
