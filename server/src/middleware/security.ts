import cors from 'cors';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { getCorsOrigins, isProduction } from '../config/env';

/** CORS: explicit allow-list in production; permissive only in development. */
export function corsMiddleware() {
  const origins = getCorsOrigins();
  return cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // server-to-server, curl, telephony webhooks
      if (!isProduction() && origins.length === 0) return cb(null, true);
      if (origins.includes(origin)) return cb(null, true);
      return cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  });
}

export function securityHeaders() {
  return helmet({
    contentSecurityPolicy: false, // API only returns JSON; CSP is set by the static frontend host
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
}

interface Bucket { count: number; resetAt: number }
const buckets = new Map<string, Bucket>();
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (now > b.resetAt) buckets.delete(k);
}, 60_000).unref();

/** Generic fixed-window limiter (per IP + key). Use a shared store (Redis) for multi-instance deployments. */
export function rateLimit(key: string, maxRequests: number, windowMs: number, by?: (req: Request) => string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test') return next();
    const id = `${key}:${by ? by(req) : req.ip}`;
    const now = Date.now();
    const b = buckets.get(id);
    if (!b || now > b.resetAt) {
      buckets.set(id, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (b.count >= maxRequests) {
      const retry = Math.ceil((b.resetAt - now) / 1000);
      res.setHeader('Retry-After', retry);
      res.status(429).json({ error: 'Too many requests. Please try again later.', retryAfterSeconds: retry });
      return;
    }
    b.count++;
    next();
  };
}
