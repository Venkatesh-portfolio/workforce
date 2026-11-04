import { query } from '../../config/db';
import { AuditService } from '../../services/AuditService';
import { OfferService } from '../../services/OfferService';
import { ExotelProvider } from '../provider/ExotelProvider';
import { TelephoneProviderFactory } from '../provider/TelephoneProviderFactory';
import { JobPromptData, VoiceTemplates } from '../templates/voiceTemplates';
import { ActiveTelephoneSession, VoiceJobQueueService } from './VoiceJobQueueService';

export class TelephoneService {
  /**
   * Normalizes incoming Indian phone numbers (handling +91, 91, 0, spaces, dashes)
   */
  static normalizePhoneNumber(phone: string): string {
    if (!phone) return '';
    let cleaned = phone.replace(/[\s\-\(\)]/g, '');
    if (cleaned.startsWith('0') && cleaned.length === 11) {
      cleaned = cleaned.substring(1);
    }
    if (cleaned.startsWith('91') && cleaned.length === 12) {
      return `+${cleaned}`;
    }
    if (!cleaned.startsWith('+') && cleaned.length === 10) {
      return `+91${cleaned}`;
    }
    return cleaned;
  }

  /**
   * Masks a phone number for UI display and audit privacy (e.g. +91 ******3220)
   */
  static maskPhoneNumber(phone: string): string {
    const norm = this.normalizePhoneNumber(phone);
    if (norm.length <= 6) return norm;
    const prefix = norm.slice(0, 4);
    const suffix = norm.slice(-4);
    return `${prefix} ******${suffix}`;
  }

  /**
   * Returns current active provider configuration status
   */
  static getProviderStatus() {
    return TelephoneProviderFactory.getProviderStatus();
  }

  /**
   * Handles an incoming call to the WORKFORCE Voice Access Number (Flow A)
   */
  static async handleIncomingCall(data: {
    callerNumber: string;
    callId?: string;
    language?: 'en' | 'te' | 'hi';
  }) {
    const provider = TelephoneProviderFactory.getProvider();
    const rawNumber = data.callerNumber;
    const normalizedNumber = this.normalizePhoneNumber(rawNumber);
    const national10 = normalizedNumber.startsWith('+91')
      ? normalizedNumber.substring(3)
      : normalizedNumber.slice(-10);
    const callId = data.callId || `CALL-IN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const maskedCaller = this.maskPhoneNumber(normalizedNumber);
    let lang: 'en' | 'te' | 'hi' = data.language || 'en';

    // 1. Identify Worker by Phone Number across standard Indian formats
    const workerRes = await query(
      `SELECT u.id as user_id, u.phone, u.status as user_status,
              w.name, w.preferred_wage, w.experience_years, w.availability_status,
              w.voice_enabled, w.voice_pin, w.languages, w.consent_status
       FROM users u
       JOIN workers w ON u.id = w.user_id
       WHERE u.phone = $1 OR u.phone = $2 OR u.phone = $3 OR u.phone = $4;`,
      [normalizedNumber, rawNumber, national10, `+91${national10}`]
    );

    // If caller number is not registered with WORKFORCE
    if (workerRes.rowCount === 0) {
      const speech = VoiceTemplates.greetingNotRegistered(lang);

      // Record call attempt in telephone_calls with active provider name
      await query(
        `INSERT INTO telephone_calls (
           call_direction, provider, provider_call_id,
           caller_number_masked, status, language, current_state, transcript
         ) VALUES ('INBOUND', $1, $2, $3, 'COMPLETED', $4, 'UNREGISTERED', $5);`,
        [provider.name, callId, maskedCaller, lang, JSON.stringify([{ role: 'system', text: speech }])]
      );

      return {
        callId,
        identified: false,
        speech,
        dtmfOptions: [],
        endCall: true,
      };
    }

    const worker = workerRes.rows[0];

    // Determine worker's language preference
    if (!data.language && Array.isArray(worker.languages) && worker.languages.length > 0) {
      const pref = worker.languages[0].toLowerCase();
      if (pref.includes('telugu')) lang = 'te';
      else if (pref.includes('hindi')) lang = 'hi';
      else lang = 'en';
    }

    // 2. Discover Suitable Open Jobs using existing MatchingService
    const jobQueue = await VoiceJobQueueService.buildJobQueueForWorker(worker.user_id);

    // If no suitable open jobs found
    if (jobQueue.length === 0) {
      const speech = VoiceTemplates.noJobsAvailable(worker.name, lang);

      await query(
        `INSERT INTO telephone_calls (
           worker_id, call_direction, provider, provider_call_id,
           caller_number_masked, status, language, current_state, transcript
         ) VALUES ($1, 'INBOUND', $2, $3, $4, 'COMPLETED', $5, 'NO_JOBS', $6);`,
        [worker.user_id, provider.name, callId, maskedCaller, lang, JSON.stringify([{ role: 'system', text: speech }])]
      );

      return {
        callId,
        identified: true,
        workerName: worker.name,
        speech,
        dtmfOptions: [],
        endCall: true,
      };
    }

    // 3. Prepare first available job in queue and its offer
    let currentJob: any = null;
    let offerId: string | null = null;
    let jobIndex = 0;

    for (let i = 0; i < jobQueue.length; i++) {
      try {
        offerId = await VoiceJobQueueService.prepareOfferForJob(worker.user_id, jobQueue[i]);
        currentJob = jobQueue[i];
        jobIndex = i;
        break;
      } catch {
        // Skip job if worker has a conflict
        continue;
      }
    }

    // If no eligible job offer could be prepared
    if (!currentJob || !offerId) {
      const speech = VoiceTemplates.noJobsAvailable(worker.name, lang);

      await query(
        `INSERT INTO telephone_calls (
           worker_id, call_direction, provider, provider_call_id,
           caller_number_masked, status, language, current_state, transcript
         ) VALUES ($1, 'INBOUND', $2, $3, $4, 'COMPLETED', $5, 'NO_JOBS', $6);`,
        [worker.user_id, provider.name, callId, maskedCaller, lang, JSON.stringify([{ role: 'system', text: speech }])]
      );

      return {
        callId,
        identified: true,
        workerName: worker.name,
        speech,
        dtmfOptions: [],
        endCall: true,
      };
    }

    const jobPromptData: JobPromptData = {
      title: currentJob.title,
      category: currentJob.category,
      locationName: currentJob.location_name || 'Nearby site',
      wage: parseFloat(currentJob.wage),
      paymentFrequency: currentJob.payment_frequency,
      date: currentJob.date,
      startTime: currentJob.start_time?.slice(0, 5) || '08:00',
      endTime: currentJob.end_time?.slice(0, 5) || '17:00',
      employerName: currentJob.employer_name || 'Verified Employer',
    };

    const promptObj = VoiceTemplates.presentJob(worker.name, jobPromptData, jobIndex, jobQueue.length, lang);

    // 4. Save Active Telephone Session
    const session: ActiveTelephoneSession = {
      callId,
      workerId: worker.user_id,
      workerName: worker.name,
      workerPhone: normalizedNumber,
      language: lang,
      jobQueue,
      currentJobIndex: jobIndex,
      currentOfferId: offerId,
      currentJobId: currentJob.id,
      state: 'PRESENTING_JOB',
    };
    VoiceJobQueueService.setSession(callId, session);

    // Log call initiation in DB with dynamic provider
    await query(
      `INSERT INTO telephone_calls (
         worker_id, job_id, offer_id, call_direction, provider, provider_call_id,
         caller_number_masked, status, language, current_state, transcript
       ) VALUES ($1, $2, $3, 'INBOUND', $4, $5, $6, 'IN_PROGRESS', $7, 'PRESENTING_JOB', $8);`,
      [
        worker.user_id,
        currentJob.id,
        offerId,
        provider.name,
        callId,
        maskedCaller,
        lang,
        JSON.stringify([{ role: 'system', text: promptObj.text }]),
      ]
    );

    await AuditService.log('CALL_INITIATED', worker.user_id, currentJob.id, {
      callId,
      direction: 'INBOUND',
      jobTitle: currentJob.title,
    });

    const voiceResponse = provider.generateVoiceResponse({
      text: promptObj.text,
      language: lang,
      dtmfOptions: promptObj.dtmfOptions,
      endCall: false,
    });

    return {
      callId,
      identified: true,
      workerName: worker.name,
      speech: promptObj.text,
      dtmfOptions: promptObj.dtmfOptions,
      exoml: (voiceResponse as any).exoml,
      currentJob: jobPromptData,
      totalInQueue: jobQueue.length,
      currentIndex: 0,
      endCall: false,
    };
  }

  /**
   * Handles DTMF Keypad Input during an active telephone call session
   */
  static async handleDTMFInput(data: {
    callId: string;
    key: string;
    lang?: 'en' | 'te' | 'hi';
  }) {
    const { callId, key } = data;
    const session = VoiceJobQueueService.getSession(callId);

    if (!session) {
      return {
        speech: 'Call session has expired. Please call back to check for work.',
        dtmfOptions: [],
        endCall: true,
      };
    }

    if (data.lang) {
      session.language = data.lang;
    }
    const lang = session.language;

    // A. POST-CONFIRMATION NAVIGATION (After booking confirmed)
    if (session.state === 'CONFIRMED' && session.confirmedBooking) {
      const b = session.confirmedBooking;
      if (key === '1') {
        return {
          speech: `Work location: ${b.locationName || 'Karimnagar site'}. Press 1 for location, 2 for time, 3 for wage, 0 to end.`,
          dtmfOptions: session.confirmedBooking.dtmfOptions,
          endCall: false,
        };
      } else if (key === '2') {
        return {
          speech: `Reporting date: ${b.date}, start time: ${b.startTime}. Please arrive on time. Press 0 to end call.`,
          dtmfOptions: session.confirmedBooking.dtmfOptions,
          endCall: false,
        };
      } else if (key === '3') {
        return {
          speech: `Wage is ₹${b.wage} per day, recorded as demo payment on completion. Press 0 to end call.`,
          dtmfOptions: session.confirmedBooking.dtmfOptions,
          endCall: false,
        };
      } else if (key === '0') {
        VoiceJobQueueService.deleteSession(callId);
        await this.finalizeCallLog(callId, '0', 'COMPLETED');
        return {
          speech: VoiceTemplates.callEnded(lang),
          dtmfOptions: [],
          endCall: true,
        };
      }
    }

    // B. JOB PRESENTATION STATE
    const currentJob = session.jobQueue[session.currentJobIndex];
    if (!currentJob) {
      return {
        speech: VoiceTemplates.noJobsAvailable(session.workerName, lang),
        dtmfOptions: [],
        endCall: true,
      };
    }

    const jobPromptData: JobPromptData = {
      title: currentJob.title,
      category: currentJob.category,
      locationName: currentJob.location_name || 'Nearby site',
      wage: parseFloat(currentJob.wage),
      paymentFrequency: currentJob.payment_frequency,
      date: currentJob.date,
      startTime: currentJob.start_time?.slice(0, 5) || '08:00',
      endTime: currentJob.end_time?.slice(0, 5) || '17:00',
      employerName: currentJob.employer_name || 'Verified Employer',
    };

    // KEY '1': ACCEPT THE CURRENT OFFER
    if (key === '1') {
      try {
        if (!session.currentOfferId) {
          throw new Error('No active offer to accept.');
        }

        // EXECUTE EXISTING ATOMIC ACCEPTANCE SERVICE!
        // This transaction locks job capacity, prevents overselling, increments workers_confirmed,
        // and transitions job status to PARTIALLY_FILLED or FILLED.
        const acceptResult = await OfferService.acceptOffer(
          session.currentOfferId,
          session.workerId
        );

        session.state = 'CONFIRMED';
        const confirmObj = VoiceTemplates.bookingConfirmed(jobPromptData, lang);
        session.confirmedBooking = {
          ...jobPromptData,
          bookingId: acceptResult.booking.id,
          dtmfOptions: confirmObj.dtmfOptions,
        };

        // Update database call record
        await query(
          `UPDATE telephone_calls
           SET status = 'COMPLETED',
               last_dtmf = '1',
               current_state = 'CONFIRMED',
               job_id = $1,
               offer_id = $2,
               booking_id = $3,
               transcript = transcript || $4::jsonb,
               ended_at = NOW(),
               updated_at = NOW()
           WHERE provider_call_id = $5;`,
          [
            currentJob.id,
            session.currentOfferId,
            acceptResult.booking.id,
            JSON.stringify([
              { role: 'user', dtmf: '1', action: 'ACCEPT_OFFER' },
              { role: 'system', text: confirmObj.text },
            ]),
            callId,
          ]
        );

        await AuditService.log('OFFER_ACCEPTED_BY_PHONE', session.workerId, acceptResult.booking.id, {
          callId,
          jobId: currentJob.id,
          wage: jobPromptData.wage,
        });

        const provider = TelephoneProviderFactory.getProvider();
        const voiceResponse = provider.generateVoiceResponse({
          text: confirmObj.text,
          language: lang,
          dtmfOptions: confirmObj.dtmfOptions,
          endCall: false,
        });

        return {
          speech: confirmObj.text,
          dtmfOptions: confirmObj.dtmfOptions,
          exoml: (voiceResponse as any).exoml,
          bookingConfirmed: true,
          bookingId: acceptResult.booking.id,
          endCall: false,
        };
      } catch (err: any) {
        // Race condition / job capacity filled
        if (err.message?.includes('filled') || err.message?.includes('capacity')) {
          const filledSpeech = VoiceTemplates.jobJustFilled(lang);
          session.state = 'JUST_FILLED';
          return {
            speech: filledSpeech,
            dtmfOptions: [
              { key: '3', label: 'Next Job', action: 'NEXT' },
              { key: '0', label: 'End Call', action: 'END' },
            ],
            endCall: false,
          };
        }

        if (err.message?.includes('expired')) {
          const expiredSpeech = VoiceTemplates.offerExpired(lang);
          return {
            speech: expiredSpeech,
            dtmfOptions: [
              { key: '3', label: 'Next Job', action: 'NEXT' },
              { key: '0', label: 'End Call', action: 'END' },
            ],
            endCall: false,
          };
        }

        return {
          speech: `Error: ${err.message}. Press 3 for next job or 0 to end.`,
          dtmfOptions: [
            { key: '3', label: 'Next Job', action: 'NEXT' },
            { key: '0', label: 'End Call', action: 'END' },
          ],
          endCall: false,
        };
      }
    }

    // KEY '2': REJECT OFFER
    if (key === '2') {
      if (session.currentOfferId) {
        await OfferService.rejectOffer(session.currentOfferId, session.workerId).catch(() => {});
        await AuditService.log('OFFER_REJECTED_BY_PHONE', session.workerId, session.currentOfferId, {
          callId,
          jobId: currentJob.id,
        });
      }

      // Automatically advance to next job
      return await this.advanceToNextJob(session, callId, lang);
    }

    // KEY '3': NEXT JOB IN QUEUE
    if (key === '3') {
      return await this.advanceToNextJob(session, callId, lang);
    }

    // KEY '9': REPEAT DETAILS
    if (key === '9') {
      const promptObj = VoiceTemplates.presentJob(
        session.workerName,
        jobPromptData,
        session.currentJobIndex,
        session.jobQueue.length,
        lang
      );
      return {
        speech: promptObj.text,
        dtmfOptions: promptObj.dtmfOptions,
        endCall: false,
      };
    }

    // KEY '0': END CALL
    if (key === '0') {
      VoiceJobQueueService.deleteSession(callId);
      await this.finalizeCallLog(callId, '0', 'COMPLETED');
      return {
        speech: VoiceTemplates.callEnded(lang),
        dtmfOptions: [],
        endCall: true,
      };
    }

    return {
      speech: 'Invalid key pressed. Press 1 to accept, 2 to reject, 3 for next job, 9 to repeat, 0 to end.',
      dtmfOptions: [
        { key: '1', label: 'Accept', action: 'ACCEPT' },
        { key: '2', label: 'Reject', action: 'REJECT' },
        { key: '3', label: 'Next Job', action: 'NEXT' },
        { key: '9', label: 'Repeat', action: 'REPEAT' },
        { key: '0', label: 'End Call', action: 'END' },
      ],
      endCall: false,
    };
  }

  private static async advanceToNextJob(
    session: ActiveTelephoneSession,
    callId: string,
    lang: 'en' | 'te' | 'hi'
  ) {
    let nextJob: any = null;
    let offerId: string | null = null;

    session.currentJobIndex += 1;
    while (session.currentJobIndex < session.jobQueue.length) {
      const candidate = session.jobQueue[session.currentJobIndex];
      try {
        offerId = await VoiceJobQueueService.prepareOfferForJob(session.workerId, candidate);
        nextJob = candidate;
        break;
      } catch {
        session.currentJobIndex += 1;
      }
    }

    if (!nextJob || !offerId || session.currentJobIndex >= session.jobQueue.length) {
      VoiceJobQueueService.deleteSession(callId);
      await this.finalizeCallLog(callId, 'NEXT_END', 'COMPLETED');
      const endSpeech =
        lang === 'te'
          ? 'మీ కోసం మరిన్ని పనులు అందుబాటులో లేవు. వర్క్‌ఫోర్స్‌ను ఉపయోగించినందుకు ధన్యవాదాలు.'
          : lang === 'hi'
          ? 'आपके लिए अब कोई अतिरिक्त काम उपलब्ध नहीं है। धन्यवाद।'
          : 'No more work opportunities in queue. Thank you for calling WORKFORCE. Goodbye.';
      return {
        speech: endSpeech,
        dtmfOptions: [],
        endCall: true,
      };
    }

    session.currentOfferId = offerId;
    session.currentJobId = nextJob.id;

    const nextJobData: JobPromptData = {
      title: nextJob.title,
      category: nextJob.category,
      locationName: nextJob.location_name || 'Nearby site',
      wage: parseFloat(nextJob.wage),
      paymentFrequency: nextJob.payment_frequency,
      date: nextJob.date,
      startTime: nextJob.start_time?.slice(0, 5) || '08:00',
      endTime: nextJob.end_time?.slice(0, 5) || '17:00',
      employerName: nextJob.employer_name || 'Verified Employer',
    };

    const promptObj = VoiceTemplates.presentJob(
      session.workerName,
      nextJobData,
      session.currentJobIndex,
      session.jobQueue.length,
      lang
    );

    return {
      speech: promptObj.text,
      dtmfOptions: promptObj.dtmfOptions,
      currentJob: nextJobData,
      currentIndex: session.currentJobIndex,
      totalInQueue: session.jobQueue.length,
      endCall: false,
    };
  }

  private static async finalizeCallLog(callId: string, dtmf: string, status: string) {
    try {
      await query(
        `UPDATE telephone_calls
         SET status = $1, last_dtmf = $2, ended_at = NOW(), updated_at = NOW()
         WHERE provider_call_id = $3;`,
        [status, dtmf, callId]
      );
    } catch (err) {
      console.error('[TelephoneService] Error finalizing call log:', err);
    }
  }

  /**
   * Retrieves live telephone call metrics for the Admin Dashboard
   */
  static async getAdminMetrics() {
    const [callsTotalRes, bookingsRes, statusRes, langRes] = await Promise.all([
      query(`SELECT COUNT(*)::int as total, COALESCE(AVG(duration_seconds), 0)::int as avg_duration FROM telephone_calls;`),
      query(`SELECT COUNT(*)::int as phone_bookings FROM bookings WHERE offer_id IN (SELECT offer_id FROM telephone_calls WHERE offer_id IS NOT NULL);`),
      query(`SELECT status, COUNT(*)::int as count FROM telephone_calls GROUP BY status;`),
      query(`SELECT language, COUNT(*)::int as count FROM telephone_calls GROUP BY language;`),
    ]);

    const callsList = await query(
      `SELECT tc.*, w.name as worker_name, j.title as job_title
       FROM telephone_calls tc
       LEFT JOIN workers w ON tc.worker_id = w.user_id
       LEFT JOIN jobs j ON tc.job_id = j.id
       ORDER BY tc.created_at DESC LIMIT 50;`
    );

    return {
      summary: {
        totalCalls: callsTotalRes.rows[0].total || 0,
        avgDurationSeconds: callsTotalRes.rows[0].avg_duration || 0,
        phoneBookings: bookingsRes.rows[0].phone_bookings || 0,
      },
      byStatus: statusRes.rows,
      byLanguage: langRes.rows,
      recentCalls: callsList.rows,
    };
  }

  /**
   * Gets worker telephone settings
   */
  static async getWorkerVoiceSettings(workerId: string) {
    const res = await query(
      `SELECT u.phone, w.voice_enabled, w.voice_job_alerts, w.callback_enabled,
              (w.voice_pin IS NOT NULL) AS has_voice_pin, w.preferred_call_window_start, w.preferred_call_window_end,
              w.consent_status, w.consent_timestamp, w.last_call_at, w.languages
       FROM workers w
       JOIN users u ON w.user_id = u.id
       WHERE w.user_id = $1;`,
      [workerId]
    );
    if (res.rowCount === 0) throw new Error('Worker not found.');
    return res.rows[0];
  }

  /**
   * Updates worker telephone settings
   */
  static async updateWorkerVoiceSettings(workerId: string, settings: any) {
    await query(
      `UPDATE workers
       SET voice_enabled = COALESCE($1, voice_enabled),
           voice_job_alerts = COALESCE($2, voice_job_alerts),
           callback_enabled = COALESCE($3, callback_enabled),
           voice_pin = COALESCE($4, voice_pin),
           preferred_call_window_start = COALESCE($5, preferred_call_window_start),
           preferred_call_window_end = COALESCE($6, preferred_call_window_end),
           languages = COALESCE($7, languages)
       WHERE user_id = $8;`,
      [
        settings.voice_enabled,
        settings.voice_job_alerts,
        settings.callback_enabled,
        settings.voice_pin,
        settings.preferred_call_window_start,
        settings.preferred_call_window_end,
        settings.languages !== undefined ? settings.languages : null,
        workerId,
      ]
    );

    await AuditService.log('VOICE_SETTINGS_UPDATED', workerId, workerId, {
      voice_enabled: settings.voice_enabled,
      voice_job_alerts: settings.voice_job_alerts,
      languages: settings.languages,
    });

    return { success: true };
  }

  /**
   * Initiates an outbound telephone call to a worker with a specific job offer (Flow B)
   */
  static async initiateOutboundCall(data: {
    offerId?: string;
    workerId?: string;
    jobId?: string;
    language?: 'en' | 'te' | 'hi';
  }) {
    let offer: any = null;
    let worker: any = null;
    let job: any = null;
    let lang: 'en' | 'te' | 'hi' = data.language || 'en';

    if (data.offerId) {
      const offerRes = await query(
        `SELECT o.*, j.title, j.category, j.wage, j.payment_frequency, j.date,
                j.start_time, j.end_time, j.employer_id,
                l.name as location_name, e.business_name as employer_name,
                w.name as worker_name, u.phone as worker_phone, w.languages
         FROM job_offers o
         JOIN jobs j ON o.job_id = j.id
         JOIN workers w ON o.worker_id = w.user_id
         JOIN users u ON w.user_id = u.id
         JOIN employers e ON j.employer_id = e.user_id
         LEFT JOIN locations l ON j.location_id = l.id
         WHERE o.id = $1;`,
        [data.offerId]
      );
      if (offerRes.rowCount === 0) throw new Error('Job offer not found.');
      offer = offerRes.rows[0];
      worker = {
        user_id: offer.worker_id,
        name: offer.worker_name,
        phone: offer.worker_phone,
        languages: offer.languages,
      };
      job = {
        id: offer.job_id,
        title: offer.title,
        category: offer.category,
        wage: offer.wage,
        payment_frequency: offer.payment_frequency,
        date: offer.date,
        start_time: offer.start_time,
        end_time: offer.end_time,
        employer_name: offer.employer_name,
        location_name: offer.location_name,
        employer_id: offer.employer_id,
      };
    } else if (data.workerId && data.jobId) {
      const workerRes = await query(
        `SELECT w.*, u.phone FROM workers w JOIN users u ON w.user_id = u.id WHERE w.user_id = $1;`,
        [data.workerId]
      );
      if (workerRes.rowCount === 0) throw new Error('Worker not found.');
      worker = workerRes.rows[0];

      const jobRes = await query(
        `SELECT j.*, l.name as location_name, e.business_name as employer_name
         FROM jobs j
         JOIN employers e ON j.employer_id = e.user_id
         LEFT JOIN locations l ON j.location_id = l.id
         WHERE j.id = $1;`,
        [data.jobId]
      );
      if (jobRes.rowCount === 0) throw new Error('Job not found.');
      job = jobRes.rows[0];

      const offerId = await VoiceJobQueueService.prepareOfferForJob(data.workerId, job);
      offer = { id: offerId };
    } else {
      throw new Error('Either offerId or both workerId and jobId must be provided.');
    }

    if (!data.language && Array.isArray(worker.languages) && worker.languages.length > 0) {
      const pref = worker.languages[0].toLowerCase();
      if (pref.includes('telugu')) lang = 'te';
      else if (pref.includes('hindi')) lang = 'hi';
      else lang = 'en';
    }

    const normalizedNumber = this.normalizePhoneNumber(worker.phone);
    const maskedCaller = this.maskPhoneNumber(normalizedNumber);
    const callId = `CALL-OUT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const jobPromptData: JobPromptData = {
      title: job.title,
      category: job.category,
      locationName: job.location_name || 'Designated site',
      wage: parseFloat(job.wage),
      paymentFrequency: job.payment_frequency,
      date: job.date,
      startTime: job.start_time?.slice(0, 5) || '08:00',
      endTime: job.end_time?.slice(0, 5) || '17:00',
      employerName: job.employer_name || 'Verified Employer',
    };

    const promptObj = VoiceTemplates.outboundOfferPrompt(
      worker.name,
      jobPromptData.employerName,
      jobPromptData,
      lang
    );

    const provider = TelephoneProviderFactory.getProvider();
    let providerCallId = callId;

    try {
      const providerRes = await provider.initiateOutboundCall({
        to: normalizedNumber,
        callId,
        workerId: worker.user_id,
        employerId: job.employer_id,
        jobId: job.id,
        offerId: offer.id,
        language: lang,
      });
      if (providerRes.callId) {
        providerCallId = providerRes.callId;
      }
    } catch (providerErr: any) {
      console.warn(`[TelephoneService] Outbound call dispatch notice (${provider.name}):`, providerErr.message);
      if (provider.name === 'EXOTEL') {
        throw providerErr;
      }
    }

    const session: ActiveTelephoneSession = {
      callId,
      workerId: worker.user_id,
      workerName: worker.name,
      workerPhone: normalizedNumber,
      language: lang,
      jobQueue: [job],
      currentJobIndex: 0,
      currentOfferId: offer.id,
      currentJobId: job.id,
      state: 'PRESENTING_JOB',
    };
    VoiceJobQueueService.setSession(callId, session);
    if (providerCallId !== callId) {
      VoiceJobQueueService.setSession(providerCallId, session);
    }

    await query(
      `INSERT INTO telephone_calls (
         worker_id, job_id, offer_id, call_direction, provider, provider_call_id,
         caller_number_masked, status, language, current_state, transcript
       ) VALUES ($1, $2, $3, 'OUTBOUND', $4, $5, $6, 'IN_PROGRESS', $7, 'PRESENTING_JOB', $8);`,
      [
        worker.user_id,
        job.id,
        offer.id,
        provider.name,
        providerCallId,
        maskedCaller,
        lang,
        JSON.stringify([{ role: 'system', text: promptObj.text }]),
      ]
    );

    await AuditService.log('CALL_INITIATED', worker.user_id, job.id, {
      callId,
      direction: 'OUTBOUND',
      jobTitle: job.title,
    });

    return {
      callId,
      providerCallId,
      identified: true,
      workerName: worker.name,
      speech: promptObj.text,
      dtmfOptions: promptObj.dtmfOptions,
      currentJob: jobPromptData,
      totalInQueue: 1,
      currentIndex: 0,
      endCall: false,
    };
  }

  /**
   * Handles telephony provider webhook for incoming/outbound call event
   */
  static async handleCallWebhook(payload: any) {
    const normalized = ExotelProvider.normalizePayload(payload);
    const from = normalized.from;
    const callSid = normalized.callSid || `CALL-IN-${Date.now()}`;
    const direction = normalized.direction;

    if (direction.toLowerCase().includes('inbound') && from) {
      const result = await this.handleIncomingCall({
        callerNumber: from,
        callId: callSid,
      });

      const provider = TelephoneProviderFactory.getProvider();
      const voiceResp = provider.generateVoiceResponse({
        text: result.speech,
        language: 'en',
        dtmfOptions: result.dtmfOptions,
        endCall: result.endCall,
      });

      return {
        status: 'OK',
        twimlOrResponse: result.speech,
        exoml: (voiceResp as any).exoml,
        ...result,
      };
    }

    return {
      status: 'OK',
      message: 'Call webhook received.',
      callSid,
    };
  }

  /**
   * Handles telephony provider webhook for DTMF gathering
   */
  static async handleDtmfWebhook(payload: any) {
    const normalized = ExotelProvider.normalizePayload(payload);
    const callSid = normalized.callSid;
    const digits = normalized.digits;
    if (!callSid || digits === undefined) {
      throw new Error('CallSid and Digits are required for DTMF webhook.');
    }
    const result = await this.handleDTMFInput({
      callId: callSid,
      key: String(digits).trim(),
    });

    const provider = TelephoneProviderFactory.getProvider();
    const voiceResp = provider.generateVoiceResponse({
      text: result.speech,
      language: 'en',
      dtmfOptions: result.dtmfOptions,
      endCall: result.endCall,
    });

    return {
      status: 'OK',
      twimlOrResponse: result.speech,
      exoml: (voiceResp as any).exoml,
      ...result,
    };
  }

  /**
   * Handles telephony provider webhook for call completion/hangup
   */
  static async handleStatusWebhook(payload: any) {
    const normalized = ExotelProvider.normalizePayload(payload);
    const callSid = normalized.callSid;
    let callStatus = normalized.status || 'COMPLETED';
    const duration = normalized.durationSeconds;
    const recordingUrl = normalized.recordingUrl;

    if (callStatus.toLowerCase() === 'no-answer') callStatus = 'NO_ANSWER';
    else if (callStatus.toLowerCase() === 'busy') callStatus = 'BUSY';
    else if (callStatus.toLowerCase() === 'failed') callStatus = 'FAILED';
    else if (callStatus.toLowerCase() === 'completed') callStatus = 'COMPLETED';
    else if (callStatus.toLowerCase().includes('progress')) callStatus = 'IN_PROGRESS';

    if (callSid) {
      await query(
        `UPDATE telephone_calls
         SET status = $1,
             duration_seconds = COALESCE(NULLIF($2, 0), duration_seconds),
             recording_url = COALESCE($3, recording_url),
             ended_at = NOW(),
             updated_at = NOW()
         WHERE provider_call_id = $4;`,
        [callStatus.toUpperCase(), duration, recordingUrl || null, callSid]
      );
    }
    return { status: 'OK', message: 'Status recorded', callSid, statusRecorded: callStatus };
  }

  /**
   * Gets recent call history for a worker
   */
  static async getWorkerCallHistory(workerId: string) {
    const res = await query(
      `SELECT tc.id, tc.provider_call_id, tc.call_direction, tc.status,
              tc.current_state, tc.duration_seconds, tc.language, tc.created_at,
              j.title as job_title, j.wage as job_wage
       FROM telephone_calls tc
       LEFT JOIN jobs j ON tc.job_id = j.id
       WHERE tc.worker_id = $1
       ORDER BY tc.created_at DESC LIMIT 20;`,
      [workerId]
    );
    return res.rows;
  }
}
