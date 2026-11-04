import { query } from '../config/db';
import { emitToAdmins, emitToUser } from '../realtime/socket';
import { TelephoneService } from '../telephone/services/TelephoneService';
import { AuditService } from './AuditService';
import { MatchingService } from './MatchingService';
import { NotificationService } from './NotificationService';
import { SettingsService } from './SettingsService';

/**
 * Swiggy-style dispatch engine:
 *  publish → match → pick top eligible workers → time-boxed offers → realtime alert
 *  → expiry sweep → next-round dispatch until filled or max rounds reached.
 * Acceptance itself stays in OfferService.acceptOffer (row-locked, capacity-checked transaction).
 */
export class DispatchService {
  private static sweeping = false;
  private static lastSweepAt: Date | null = null;
  private static lastSweepError: string | null = null;

  static async dispatchJob(jobId: string): Promise<{ dispatched: number; round: number; candidates: number; reason?: string }> {
    const cfg = await SettingsService.get('dispatch');
    const jobRes = await query(
      `SELECT j.*, l.name AS location_name, e.business_name AS employer_name
       FROM jobs j LEFT JOIN locations l ON l.id = j.location_id LEFT JOIN employers e ON e.user_id = j.employer_id
       WHERE j.id = $1;`,
      [jobId]
    );
    if (!jobRes.rowCount) throw new Error('Job not found.');
    const job = jobRes.rows[0];

    const done = (reason: string, round = 0) => ({ dispatched: 0, round, candidates: 0, reason });
    if (!['OPEN', 'PARTIALLY_FILLED'].includes(job.status)) return done(`Job status is ${job.status}`);
    const remaining = job.workers_needed - job.workers_confirmed;
    if (remaining <= 0) return done('Job already filled');

    const stats = await query(
      `SELECT COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending, COALESCE(MAX(dispatch_round), 0)::int AS last_round
       FROM job_offers WHERE job_id = $1;`,
      [jobId]
    );
    const { pending, last_round } = stats.rows[0];
    const slots = remaining * cfg.batch_multiplier - pending;
    if (slots <= 0) return done('Enough offers are already pending', last_round);
    const round = last_round + 1;
    if (round > cfg.max_rounds) {
      await this.logEvent(jobId, round, 0, 0, 'Max dispatch rounds reached');
      return done('Max dispatch rounds reached', last_round);
    }

    const offered = await query('SELECT DISTINCT worker_id FROM job_offers WHERE job_id = $1;', [jobId]);
    const alreadyOffered = new Set(offered.rows.map((r) => r.worker_id));
    const reqSkills = await query('SELECT 1 FROM job_requirements WHERE job_id = $1 LIMIT 1;', [jobId]);
    const needsSkills = !!reqSkills.rowCount;

    const matches = await MatchingService.getMatchesForJob(jobId);
    const eligible = matches.filter(
      (m) =>
        !alreadyOffered.has(m.worker_id) &&
        m.availability_score > 0 &&
        (!needsSkills || m.skill_score > 0) &&
        m.total_score >= cfg.min_match_score
    );
    const picked = eligible.slice(0, slots);

    let dispatched = 0;
    for (const m of picked) {
      const ins = await query(
        `INSERT INTO job_offers (job_id, worker_id, employer_id, wage, date, time, expiry, status, message, dispatch_round, source)
         VALUES ($1, $2, $3, $4, $5, $6, NOW() + ($7 || ' seconds')::interval, 'PENDING', $8, $9, 'DISPATCH')
         ON CONFLICT (job_id, worker_id) WHERE status = 'PENDING' DO NOTHING
         RETURNING *;`,
        [job.id, m.worker_id, job.employer_id, job.wage, job.date, job.start_time, String(cfg.offer_expiry_seconds),
          `Matched ${m.total_score}% for "${job.title}"`, round]
      );
      if (!ins.rowCount) continue;
      const offer = ins.rows[0];
      dispatched++;

      await NotificationService.create(m.worker_id, 'NEW_OFFER', `New job offer: "${job.title}" — ₹${job.wage}. Respond before it expires.`, offer.id);
      emitToUser(m.worker_id, 'offer:new', {
        offer_id: offer.id,
        job_id: job.id,
        job_title: job.title,
        employer_name: job.employer_name,
        location_name: job.location_name,
        wage: job.wage,
        payment_frequency: job.payment_frequency,
        date: job.date,
        start_time: job.start_time,
        end_time: job.end_time,
        workers_needed: job.workers_needed,
        match_score: m.total_score,
        expiry: offer.expiry,
      });

      if (cfg.voice_dispatch) await this.enqueueVoiceCall(offer.id, m.worker_id);
    }

    await this.logEvent(jobId, round, eligible.length, dispatched, dispatched ? null : 'No eligible workers available');
    emitToUser(job.employer_id, 'dispatch:update', { job_id: jobId, round, dispatched, candidates: eligible.length });
    emitToAdmins('dispatch:update', { job_id: jobId, round, dispatched });
    if (dispatched) await AuditService.log('JOB_DISPATCHED', null, jobId, { round, dispatched, candidates: eligible.length }).catch(() => {});
    return { dispatched, round, candidates: eligible.length };
  }

  private static async logEvent(jobId: string, round: number, candidates: number, dispatched: number, reason: string | null) {
    await query('INSERT INTO dispatch_events (job_id, round, candidates, dispatched, reason) VALUES ($1, $2, $3, $4, $5);', [
      jobId, round, candidates, dispatched, reason,
    ]);
  }

  /** Called after a successful acceptance: withdraw remaining pending offers once the job is full. */
  static async onOfferAccepted(jobId: string, employerId: string) {
    const job = await query('SELECT workers_needed, workers_confirmed, title FROM jobs WHERE id = $1;', [jobId]);
    const j = job.rows[0];
    if (j && j.workers_confirmed >= j.workers_needed) {
      const withdrawn = await query(
        `UPDATE job_offers SET status = 'CANCELLED', responded_at = NOW() WHERE job_id = $1 AND status = 'PENDING' RETURNING id, worker_id;`,
        [jobId]
      );
      for (const o of withdrawn.rows) {
        emitToUser(o.worker_id, 'offer:withdrawn', { offer_id: o.id, reason: 'All positions filled' });
        await query(`UPDATE voice_call_queue SET status = 'CANCELLED', updated_at = NOW() WHERE offer_id = $1 AND status = 'QUEUED';`, [o.id]);
      }
    }
    emitToUser(employerId, 'booking:update', { job_id: jobId });
  }

  static async onOfferRejected(offerId: string) {
    const r = await query('SELECT job_id FROM job_offers WHERE id = $1;', [offerId]);
    const cfg = await SettingsService.get('dispatch');
    if (r.rowCount && cfg.auto_dispatch) await this.dispatchJob(r.rows[0].job_id).catch(() => {});
  }

  /** Expire stale offers and dispatch the next round for jobs still needing workers. */
  static async sweep() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const expired = await query(
        `UPDATE job_offers SET status = 'EXPIRED', responded_at = NOW() WHERE status = 'PENDING' AND expiry < NOW()
         RETURNING id, job_id, worker_id, source;`
      );
      const jobs = new Set<string>();
      for (const o of expired.rows) {
        emitToUser(o.worker_id, 'offer:expired', { offer_id: o.id });
        if (o.source === 'DISPATCH') jobs.add(o.job_id);
      }
      const cfg = await SettingsService.get('dispatch');
      if (cfg.auto_dispatch) {
        for (const jobId of jobs) await this.dispatchJob(jobId).catch(() => {});
      }
      await this.processVoiceQueue();
      this.lastSweepAt = new Date();
      this.lastSweepError = null;
    } catch (err: any) {
      this.lastSweepError = err.message;
    } finally {
      this.sweeping = false;
    }
  }

  static startSweeper(intervalMs = 15_000) {
    setInterval(() => this.sweep(), intervalMs).unref();
  }

  static status() {
    return { lastSweepAt: this.lastSweepAt, lastSweepError: this.lastSweepError, running: this.sweeping };
  }

  // ---------------- Outbound voice queue ----------------

  static async enqueueVoiceCall(offerId: string, workerId: string) {
    const w = await query(
      `SELECT voice_enabled, voice_job_alerts, consent_status, languages FROM workers WHERE user_id = $1;`,
      [workerId]
    );
    const worker = w.rows[0];
    if (!worker || !worker.voice_enabled || !worker.voice_job_alerts || worker.consent_status !== 'OPTED_IN') return;
    const ivr = await SettingsService.get('ivr');
    const langs: string[] = worker.languages || [];
    const language = langs.includes('Telugu') ? 'te' : langs.includes('Hindi') ? 'hi' : ivr.default_language || 'en';
    await query(
      `INSERT INTO voice_call_queue (offer_id, worker_id, language, max_attempts) VALUES ($1, $2, $3, $4) ON CONFLICT (offer_id) DO NOTHING;`,
      [offerId, workerId, language, ivr.max_call_attempts]
    );
  }

  static async processVoiceQueue() {
    const ivr = await SettingsService.get('ivr');
    const due = await query(
      `UPDATE voice_call_queue SET status = 'CALLING', attempts = attempts + 1, updated_at = NOW()
       WHERE id IN (
         SELECT q.id FROM voice_call_queue q JOIN job_offers o ON o.id = q.offer_id
         WHERE q.status IN ('QUEUED') AND q.next_attempt_at <= NOW() AND o.status = 'PENDING'
         ORDER BY q.next_attempt_at LIMIT 5 FOR UPDATE SKIP LOCKED
       ) RETURNING *;`
    );
    for (const item of due.rows) {
      try {
        const result: any = await TelephoneService.initiateOutboundCall({ offerId: item.offer_id, language: item.language });
        await query(`UPDATE voice_call_queue SET status = 'COMPLETED', call_id = $2, updated_at = NOW() WHERE id = $1;`, [
          item.id, result?.callId || result?.call?.id || null,
        ]);
      } catch (err: any) {
        const retry = item.attempts < item.max_attempts;
        await query(
          `UPDATE voice_call_queue SET status = $2, last_error = $3, next_attempt_at = NOW() + ($4 || ' minutes')::interval, updated_at = NOW() WHERE id = $1;`,
          [item.id, retry ? 'QUEUED' : 'FAILED', String(err.message).slice(0, 500), String(ivr.retry_delay_minutes)]
        );
      }
    }
  }

  static async getJobDispatchStatus(jobId: string) {
    const offers = await query(
      `SELECT status, COUNT(*)::int AS n FROM job_offers WHERE job_id = $1 GROUP BY status;`,
      [jobId]
    );
    const events = await query('SELECT round, candidates, dispatched, reason, created_at FROM dispatch_events WHERE job_id = $1 ORDER BY created_at DESC LIMIT 20;', [jobId]);
    return { offers: Object.fromEntries(offers.rows.map((r) => [r.status, r.n])), events: events.rows };
  }
}
