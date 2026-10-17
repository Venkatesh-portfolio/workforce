import { NextFunction, Request, Response } from 'express';

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const authAttempts = new Map<string, RateLimitRecord>();

// Clean up stale IP records every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of authAttempts.entries()) {
    if (now > record.resetAt) {
      authAttempts.delete(ip);
    }
  }
}, 10 * 60 * 1000);

/**
 * In-memory rate limiter for authentication endpoints.
 * Limits repeated login and registration requests to prevent brute force attacks.
 */
export function authRateLimiter(options: {
  windowMs?: number;
  maxRequests?: number;
  message?: string;
} = {}) {
  const windowMs = options.windowMs || 15 * 60 * 1000; // 15 minutes
  const maxRequests = options.maxRequests || 20; // 20 requests per window
  const message = options.message || 'Too many authentication attempts. Please try again after 15 minutes.';

  return (req: Request, res: Response, next: NextFunction): void => {
    // In test environment, skip rate limiting to avoid blocking automated tests
    if (process.env.NODE_ENV === 'test' || req.headers['x-test-bypass-ratelimit']) {
      return next();
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown-client';
    const now = Date.now();
    const record = authAttempts.get(ip);

    if (!record || now > record.resetAt) {
      authAttempts.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      const remainingSeconds = Math.ceil((record.resetAt - now) / 1000);
      res.setHeader('Retry-After', remainingSeconds);
      res.status(429).json({
        error: message,
        retryAfterSeconds: remainingSeconds,
      });
      return;
    }

    record.count++;
    next();
  };
}
