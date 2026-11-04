import { Request, Response, Router } from 'express';
import { query } from '../config/db';
import { isProduction } from '../config/env';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';
import { rateLimit } from '../middleware/security';
import { AuditService } from '../services/AuditService';
import { AuthService } from '../services/AuthService';
import { SessionService } from '../services/SessionService';

const router = Router();
const REFRESH_COOKIE = 'wf_refresh';

function meta(req: Request) {
  return { userAgent: req.headers['user-agent'], ip: req.ip };
}

function setRefreshCookie(res: Response, raw: string) {
  res.cookie(REFRESH_COOKIE, raw, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: parseInt(process.env.REFRESH_TTL_DAYS || '30', 10) * 86400_000,
  });
}

function readRefresh(req: Request): string {
  if (req.body?.refreshToken) return String(req.body.refreshToken); // native apps
  const cookie = req.headers.cookie || '';
  const m = cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${REFRESH_COOKIE}=`));
  return m ? decodeURIComponent(m.slice(REFRESH_COOKIE.length + 1)) : '';
}

async function issueSession(req: Request, res: Response, user: { id: string; email: string; role: string }) {
  const refresh = await SessionService.issueRefresh(user.id, meta(req));
  setRefreshCookie(res, refresh.raw);
  // Web uses the HttpOnly cookie; the body copy is for the future native Android app (secure storage).
  return { token: SessionService.signAccess(user), refreshToken: refresh.raw };
}

const fail = (res: Response, err: any, fallback = 400) =>
  res.status(err.status || fallback).json({ error: err.message || 'Request failed.' });

const otpLimiter = rateLimit('otp', 10, 15 * 60_000);

router.post('/register', authRateLimiter({ maxRequests: 15, windowMs: 15 * 60 * 1000 }), async (req, res) => {
  try {
    const result = await AuthService.register(req.body);
    const session = await issueSession(req, res, result.user);
    res.status(201).json({ ...result, ...session });
  } catch (err: any) {
    fail(res, err);
  }
});

router.post('/login', authRateLimiter({ maxRequests: 20, windowMs: 15 * 60 * 1000 }), async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      res.status(400).json({ error: 'Email/phone and password are required.' });
      return;
    }
    const result = await AuthService.login(identifier, password);
    const session = await issueSession(req, res, result.user);
    res.json({ ...result, ...session });
  } catch (err: any) {
    fail(res, err, 401);
  }
});

// ---- Mobile OTP login ----
router.post('/otp/request', otpLimiter, async (req, res) => {
  try {
    res.json(await SessionService.requestOtp(req.body.phone, 'LOGIN'));
  } catch (err: any) {
    fail(res, err);
  }
});

router.post('/otp/verify', otpLimiter, async (req, res) => {
  try {
    const userId = await SessionService.verifyOtp(req.body.challengeId, req.body.code, 'LOGIN');
    const u = await query('SELECT status FROM users WHERE id = $1', [userId]);
    if (u.rows[0]?.status === 'SUSPENDED') {
      res.status(403).json({ error: 'Your account is suspended. Please contact support.' });
      return;
    }
    await query('UPDATE users SET last_login = NOW() WHERE id = $1;', [userId]);
    const me = await AuthService.getMe(userId);
    await AuditService.log('LOGIN_SUCCESS', userId, userId, { method: 'OTP' }).catch(() => {});
    const session = await issueSession(req, res, me.user);
    res.json({ ...me, ...session });
  } catch (err: any) {
    fail(res, err, 401);
  }
});

// ---- Password & voice PIN recovery (OTP based) ----
router.post('/password/reset-request', otpLimiter, async (req, res) => {
  try {
    res.json(await SessionService.requestOtp(req.body.phone, 'PASSWORD_RESET'));
  } catch (err: any) {
    fail(res, err);
  }
});

router.post('/password/reset', otpLimiter, async (req, res) => {
  try {
    await SessionService.resetPassword(req.body.challengeId, req.body.code, req.body.newPassword);
    res.json({ success: true, message: 'Password updated. Please log in with your new password.' });
  } catch (err: any) {
    fail(res, err);
  }
});

router.post('/pin/reset-request', otpLimiter, async (req, res) => {
  try {
    res.json(await SessionService.requestOtp(req.body.phone, 'PIN_RESET'));
  } catch (err: any) {
    fail(res, err);
  }
});

router.post('/pin/reset', otpLimiter, async (req, res) => {
  try {
    await SessionService.resetPin(req.body.challengeId, req.body.code, String(req.body.newPin || ''));
    res.json({ success: true, message: 'Telephone PIN updated.' });
  } catch (err: any) {
    fail(res, err);
  }
});

// ---- Session management ----
router.post('/refresh', rateLimit('refresh', 60, 15 * 60_000), async (req, res) => {
  try {
    const result = await SessionService.rotate(readRefresh(req), meta(req));
    setRefreshCookie(res, result.refreshToken);
    res.json(result);
  } catch (err: any) {
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    fail(res, err, 401);
  }
});

router.post('/logout', async (req, res) => {
  await SessionService.revoke(readRefresh(req)).catch(() => {});
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
  res.json({ success: true });
});

router.post('/logout-all', authenticate, async (req: AuthRequest, res) => {
  await SessionService.revokeAll(req.user!.id);
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
  res.json({ success: true });
});

router.get('/sessions', authenticate, async (req: AuthRequest, res) => {
  res.json(await SessionService.listSessions(req.user!.id));
});

router.delete('/sessions/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    await SessionService.revokeSessionById(req.user!.id, req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    fail(res, err);
  }
});

router.get('/me', authenticate, async (req: AuthRequest, res) => {
  try {
    res.json(await AuthService.getMe(req.user!.id));
  } catch (err: any) {
    fail(res, err);
  }
});

// ---- Privacy: account deletion request (processed by admins) ----
router.post('/account/deletion-request', authenticate, async (req: AuthRequest, res) => {
  try {
    const r = await query(
      `INSERT INTO account_deletion_requests (user_id, reason) VALUES ($1, $2)
       ON CONFLICT (user_id) WHERE status = 'PENDING' DO NOTHING RETURNING *;`,
      [req.user!.id, String(req.body.reason || '').slice(0, 1000) || null]
    );
    await AuditService.log('ACCOUNT_DELETION_REQUESTED', req.user!.id, req.user!.id, {});
    res.status(201).json(r.rows[0] || { status: 'PENDING', message: 'A deletion request is already pending.' });
  } catch (err: any) {
    fail(res, err);
  }
});

router.get('/account/deletion-request', authenticate, async (req: AuthRequest, res) => {
  const r = await query(
    'SELECT id, status, created_at, processed_at FROM account_deletion_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
    [req.user!.id]
  );
  res.json(r.rows[0] || null);
});

export default router;
