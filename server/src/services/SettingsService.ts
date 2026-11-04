import { query } from '../config/db';
import { AuditService } from './AuditService';

export const SETTINGS_DEFAULTS: Record<string, any> = {
  matching_weights: { skills: 0.4, location: 0.2, availability: 0.15, wage: 0.1, experience: 0.15 },
  dispatch: {
    auto_dispatch: true,
    offer_expiry_seconds: 120,
    batch_multiplier: 2,
    max_rounds: 5,
    min_match_score: 40,
    voice_dispatch: false,
  },
  ivr: { languages: ['te', 'hi', 'en'], default_language: 'te', max_call_attempts: 2, retry_delay_minutes: 10 },
  notifications: { dedupe_window_seconds: 60 },
  languages: ['en', 'te', 'hi'],
  job_categories: [
    'Construction', 'Agriculture', 'Electrical', 'Plumbing', 'Painting', 'Carpentry', 'Mechanic',
    'Delivery', 'Driving', 'Security', 'Cleaning', 'Manufacturing', 'Hospitality', 'Household', 'Professional', 'General',
  ],
  policies: { worker_cancellation_window_hours: 12, max_worker_cancellations_before_review: 3 },
};

const cache = new Map<string, { value: any; at: number }>();
const TTL_MS = 30_000;

export class SettingsService {
  static async get<T = any>(key: string): Promise<T> {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
    const res = await query('SELECT value FROM platform_settings WHERE key = $1', [key]).catch(() => null);
    const stored = res && res.rowCount ? res.rows[0].value : undefined;
    const def = SETTINGS_DEFAULTS[key];
    const value = stored === undefined ? def : Array.isArray(def) ? stored : { ...def, ...stored };
    cache.set(key, { value, at: Date.now() });
    return value;
  }

  static async getAll() {
    const out: Record<string, any> = {};
    for (const key of Object.keys(SETTINGS_DEFAULTS)) out[key] = await this.get(key);
    return out;
  }

  static validate(key: string, value: any) {
    if (!(key in SETTINGS_DEFAULTS)) throw new Error(`Unknown setting '${key}'.`);
    if (key === 'matching_weights') {
      const keys = ['skills', 'location', 'availability', 'wage', 'experience'];
      for (const k of keys) {
        if (typeof value[k] !== 'number' || value[k] < 0 || value[k] > 1) throw new Error(`Weight '${k}' must be between 0 and 1.`);
      }
      const sum = keys.reduce((s, k) => s + value[k], 0);
      if (Math.abs(sum - 1) > 0.001) throw new Error(`Matching weights must add up to 1.0 (currently ${sum.toFixed(2)}).`);
    }
    if (key === 'dispatch') {
      const v = { ...SETTINGS_DEFAULTS.dispatch, ...value };
      if (v.offer_expiry_seconds < 30 || v.offer_expiry_seconds > 86400) throw new Error('offer_expiry_seconds must be 30–86400.');
      if (v.batch_multiplier < 1 || v.batch_multiplier > 10) throw new Error('batch_multiplier must be 1–10.');
      if (v.max_rounds < 1 || v.max_rounds > 20) throw new Error('max_rounds must be 1–20.');
      if (v.min_match_score < 0 || v.min_match_score > 100) throw new Error('min_match_score must be 0–100.');
    }
  }

  static async set(key: string, value: any, actorId: string) {
    this.validate(key, value);
    const previous = await this.get(key);
    await query(
      `INSERT INTO platform_settings (key, value, updated_by, updated_at) VALUES ($1, $2, $3, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_by = $3, updated_at = NOW()`,
      [key, JSON.stringify(value), actorId]
    );
    cache.delete(key);
    await AuditService.log('SETTINGS_UPDATED', actorId, null, { key, previous, value });
    return this.get(key);
  }
}
