import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { query, withTransaction } from '../config/db';
import { getJwtSecret, isProduction } from '../config/env';
import { AuditService } from './AuditService';
import { SmsService } from './SmsService';

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
const REFRESH_TTL_DAYS = parseInt(process.env.REFRESH_TTL_DAYS || '30', 10);
const OTP_TTL_SECONDS = 300;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_15_MIN = 3;

function httpError(status: number, message: string) {
  const e: any = new Error(message);
  e.status = status;
  return e;
}

function otpHash(code: string) {
  const pepper = process.env.OTP_PEPPER || (isProduction() ? '' : 'dev-only-otp-pepper');
  if (!pepper) throw new Error('OTP_PEPPER is not configured.');
  return sha256(`${code}:${pepper}`);
}

export function normalizePhone(value: string): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return digits ? `+${digits}` : '';
}

function phoneVariants(value: string): string[] {
  const digits = String(value || '').replace(/\D/g, '');
  const v = new Set<string>([String(value).trim(), digits, `+${digits}`]);
  if (digits.length === 10) v.add(`+91${digits}`);
  if (digits.length === 12 && digits.startsWith('91')) v.add(digits.slice(2));
  return [...v].filter(Boolean);
}

export interface SessionMeta { userAgent?: string; ip?: string }

export class SessionService {
  static signAccess(user: { id: string; email: string; role: string }) {
    return jwt.sign({ id: user.id, email: user.email, role: user.role }, getJwtSecret(), {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES_IN || '30m',
    } as any);
  }

  static async issueRefresh(userId: string, meta: SessionMeta = {}, familyId?: string, client?: any): Promise<{ raw: string; id: string }> {
    const raw = crypto.randomBytes(48).toString('base64url');
    const runner = client || { query };
    const res = await runner.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, family_id, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, $5, NOW() + ($6 || ' days')::interval) RETURNING id;`,
      [userId, sha256(raw), familyId || crypto.randomUUID(), meta.userAgent?.slice(0, 255) || null, meta.ip || null, String(REFRESH_TTL_DAYS)]
    );
    return { raw, id: res.rows[0].id };
  }

  /** Rotates a refresh token. Re-use of a rotated token revokes the whole family. */
  static async rotate(raw: string, meta: SessionMeta = {}) {
    if (!raw) throw httpError(401, 'Session expired. Please log in again.');
    const outcome = await withTransaction(async (c) => {
      const r = await c.query('SELECT * FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE;', [sha256(raw)]);
      if (!r.rowCount) return { kind: 'invalid' as const };
      const t = r.rows[0];
      if (t.revoked_at) return { kind: 'reuse' as const, familyId: t.family_id, userId: t.user_id };
      if (new Date(t.expires_at) <= new Date()) return { kind: 'invalid' as const };

      const u = await c.query('SELECT id, email, phone, role, status FROM users WHERE id = $1;', [t.user_id]);
      if (!u.rowCount || u.rows[0].status === 'SUSPENDED') return { kind: 'invalid' as const };

      const next = await this.issueRefresh(t.user_id, meta, t.family_id, c);
      await c.query(
        `UPDATE refresh_tokens SET revoked_at = NOW(), revoke_reason = 'ROTATED', last_used_at = NOW(), replaced_by = $2 WHERE id = $1;`,
        [t.id, next.id]
      );
      return { kind: 'ok' as const, user: u.rows[0], refreshToken: next.raw };
    });

    if (outcome.kind === 'reuse') {
      await query(
        `UPDATE refresh_tokens SET revoked_at = NOW(), revoke_reason = 'REUSE_DETECTED' WHERE family_id = $1 AND revoked_at IS NULL;`,
        [outcome.familyId]
      );
      await AuditService.log('REFRESH_TOKEN_REUSE_DETECTED', outcome.userId, outcome.userId, {}).catch(() => {});
      throw httpError(401, 'Session invalidated for security. Please log in again.');
    }
    if (outcome.kind === 'invalid') throw httpError(401, 'Session expired. Please log in again.');
    return { user: outcome.user, refreshToken: outcome.refreshToken, token: this.signAccess(outcome.user) };
  }

  static async revoke(raw: string, reason = 'LOGOUT') {
    if (!raw) return;
    await query(`UPDATE refresh_tokens SET revoked_at = NOW(), revoke_reason = $2 WHERE token_hash = $1 AND revoked_at IS NULL;`, [sha256(raw), reason]);
  }

  static async revokeAll(userId: string, reason = 'LOGOUT_ALL') {
    await query(`UPDATE refresh_tokens SET revoked_at = NOW(), revoke_reason = $2 WHERE user_id = $1 AND revoked_at IS NULL;`, [userId, reason]);
  }

  static async listSessions(userId: string) {
    const r = await query(
      `SELECT id, user_agent, ip_address, created_at, last_used_at, expires_at FROM refresh_tokens
       WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC;`,
      [userId]
    );
    return r.rows;
  }

  static async revokeSessionById(userId: string, sessionId: string) {
    const r = await query(
      `UPDATE refresh_tokens SET revoked_at = NOW(), revoke_reason = 'USER_REVOKED' WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL;`,
      [sessionId, userId]
    );
    if (!r.rowCount) throw httpError(404, 'Session not found.');
  }

  // ---------------- OTP ----------------

  static async requestOtp(phoneInput: string, purpose: 'LOGIN' | 'PASSWORD_RESET' | 'PIN_RESET') {
    const phone = normalizePhone(phoneInput);
    if (phone.length < 12) throw httpError(400, 'Please enter a valid 10-digit mobile number.');
    if (!SmsService.isAvailable()) throw httpError(503, 'SMS OTP is not available yet. Please use email and password.');

    const recent = await query(
      `SELECT COUNT(*)::int AS n FROM otp_challenges WHERE phone = $1 AND created_at > NOW() - INTERVAL '15 minutes';`,
      [phone]
    );
    if (recent.rows[0].n >= OTP_MAX_PER_15_MIN) throw httpError(429, 'Too many codes requested. Please wait 15 minutes.');

    const u = await query(`SELECT id, role, status FROM users WHERE phone = ANY($1::text[]) LIMIT 1;`, [phoneVariants(phone)]);
    const user = u.rows[0];
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

    // A challenge row is always created (with a hash nobody knows when the user doesn't exist)
    // so responses never reveal whether a phone number is registered.
    const valid = user && user.status !== 'SUSPENDED' && (purpose !== 'PIN_RESET' || user.role === 'WORKER');
    const hash = valid ? otpHash(code) : sha256(crypto.randomBytes(32).toString('hex'));
    const ins = await query(
      `INSERT INTO otp_challenges (phone, user_id, purpose, code_hash, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + ($5 || ' seconds')::interval) RETURNING id;`,
      [phone, valid ? user.id : null, purpose, hash, String(OTP_TTL_SECONDS)]
    );

    let devCode: string | undefined;
    if (valid) {
      await SmsService.send(phone, `${code} is your WORKFORCE verification code. Valid for 5 minutes. Do not share it.`);
      if (SmsService.isMock() && !isProduction()) devCode = code;
      await AuditService.log('OTP_REQUESTED', user.id, user.id, { purpose, provider: SmsService.provider() }).catch(() => {});
    }

    return {
      challengeId: ins.rows[0].id,
      expiresInSeconds: OTP_TTL_SECONDS,
      message: 'If this number is registered, a verification code has been sent.',
      ...(devCode ? { devCode, devNotice: 'DEVELOPMENT MODE — no SMS sent. This code is shown only in non-production environments.' } : {}),
    };
  }

  /** Verifies and consumes an OTP. Returns the user id on success. */
  static async verifyOtp(challengeId: string, code: string, purpose: string): Promise<string> {
    if (!challengeId || !/^\d{6}$/.test(String(code || ''))) throw httpError(400, 'Enter the 6-digit code.');
    const r = await query(`SELECT * FROM otp_challenges WHERE id = $1 AND purpose = $2;`, [challengeId, purpose]).catch(() => null);
    const ch = r?.rows[0];
    if (!ch || ch.consumed_at || new Date(ch.expires_at) <= new Date()) throw httpError(401, 'Code expired. Please request a new one.');
    if (ch.attempts >= OTP_MAX_ATTEMPTS) throw httpError(429, 'Too many wrong attempts. Please request a new code.');

    const ok = ch.user_id && crypto.timingSafeEqual(Buffer.from(otpHash(String(code))), Buffer.from(ch.code_hash));
    if (!ok) {
      await query('UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1;', [challengeId]);
      throw httpError(401, 'Incorrect code.');
    }
    const consumed = await query(
      'UPDATE otp_challenges SET consumed_at = NOW() WHERE id = $1 AND consumed_at IS NULL RETURNING user_id;',
      [challengeId]
    );
    if (!consumed.rowCount) throw httpError(401, 'Code already used.');
    return consumed.rows[0].user_id;
  }

  static async resetPassword(challengeId: string, code: string, newPassword: string) {
    if (!newPassword || newPassword.length < 8) throw httpError(400, 'New password must be at least 8 characters.');
    const userId = await this.verifyOtp(challengeId, code, 'PASSWORD_RESET');
    const hash = await bcrypt.hash(newPassword, 10);
    await query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2;', [hash, userId]);
    await this.revokeAll(userId, 'PASSWORD_RESET');
    await AuditService.log('PASSWORD_RESET', userId, userId, {});
  }

  static async resetPin(challengeId: string, code: string, newPin: string) {
    if (!/^\d{4,6}$/.test(String(newPin || ''))) throw httpError(400, 'PIN must be 4 to 6 digits.');
    if (['1234', '0000', '1111', '123456'].includes(newPin)) throw httpError(400, 'Please choose a less predictable PIN.');
    const userId = await this.verifyOtp(challengeId, code, 'PIN_RESET');
    await query('UPDATE workers SET voice_pin = $1 WHERE user_id = $2;', [newPin, userId]);
    await AuditService.log('VOICE_PIN_RESET', userId, userId, {});
  }
}
