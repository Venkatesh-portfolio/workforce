import { query } from '../../config/db';
import { MatchingService } from '../../services/MatchingService';
import { OfferService } from '../../services/OfferService';

export interface ActiveTelephoneSession {
  callId: string;
  workerId: string;
  workerName: string;
  workerPhone: string;
  language: 'en' | 'te' | 'hi';
  jobQueue: any[];
  currentJobIndex: number;
  currentOfferId?: string;
  currentJobId?: string;
  state:
    | 'IDENTIFIED'
    | 'PIN_REQUIRED'
    | 'PRESENTING_JOB'
    | 'CONFIRMED'
    | 'JUST_FILLED'
    | 'ENDED';
  confirmedBooking?: any;
}

export class VoiceJobQueueService {
  // Active call sessions indexed by callId
  private static sessions: Map<string, ActiveTelephoneSession> = new Map();

  static getSession(callId: string): ActiveTelephoneSession | undefined {
    return this.sessions.get(callId);
  }

  static setSession(callId: string, session: ActiveTelephoneSession) {
    this.sessions.set(callId, session);
  }

  static deleteSession(callId: string) {
    this.sessions.delete(callId);
  }

  /**
   * Builds an ordered queue of suitable open jobs for the worker using existing MatchingService
   */
  static async buildJobQueueForWorker(workerId: string): Promise<any[]> {
    // 1. Re-use existing MatchingService to fetch ranked matches
    const matchedJobs = await MatchingService.getMatchesForWorker(workerId);

    // 2. Filter out jobs that are already filled or expired, or where worker has schedule conflicts
    const eligibleJobs = matchedJobs.filter(
      (j) =>
        ['OPEN', 'PARTIALLY_FILLED'].includes(j.status) &&
        j.workers_confirmed < j.workers_needed &&
        (j.match_details?.availability_score === undefined || j.match_details?.availability_score > 0)
    );

    return eligibleJobs;
  }

  /**
   * Prepares or retrieves a pending offer for the current job in the queue
   */
  static async prepareOfferForJob(
    workerId: string,
    job: any
  ): Promise<string> {
    // Check if pending offer already exists for this worker and job
    const existingOfferRes = await query(
      `SELECT id FROM job_offers
       WHERE job_id = $1 AND worker_id = $2 AND status = 'PENDING'
       ORDER BY created_at DESC LIMIT 1;`,
      [job.id, workerId]
    );

    if (existingOfferRes.rowCount && existingOfferRes.rowCount > 0) {
      return existingOfferRes.rows[0].id;
    }

    // If not, create a new pending offer using the existing OfferService
    const newOffer = await OfferService.sendOffer({
      job_id: job.id,
      worker_id: workerId,
      employer_id: job.employer_id,
      wage: parseFloat(job.wage),
      message: 'Telephone voice opportunity offer',
    });

    return newOffer.id;
  }
}
