import { query } from '../config/db';
import { JobService } from './JobService';
import { MatchingService } from './MatchingService';
import { OfferService } from './OfferService';
import { BookingService } from './BookingService';
import { AIJobParser } from './AIJobParser';

export interface AssistantResponse {
  replyText: string;
  speechText: string;
  language: 'en' | 'te' | 'hi';
  actionProposed?: {
    type: 'PUBLISH_JOB' | 'ACCEPT_OFFER' | 'REJECT_OFFER' | 'NAVIGATE';
    summary: string;
    payload: any;
    requiresConfirmation: boolean;
  };
  missingFields?: string[];
  dataPayload?: any;
}

export class AIAssistantService {
  /**
   * Logs agent actions and tool invocations to ai_workflow_logs table
   */
  static async logWorkflow(data: {
    workflowId: string;
    userId?: string;
    agentRole: string;
    toolName: string;
    inputParams: any;
    outputResult?: any;
    status: 'STARTED' | 'COMPLETED' | 'FAILED' | 'AWAITING_APPROVAL' | 'CANCELLED';
    errorMessage?: string;
    approvalRequired?: boolean;
    approvedBy?: string;
  }) {
    try {
      await query(
        `INSERT INTO ai_workflow_logs (
           workflow_id, user_id, agent_role, tool_name, input_params,
           output_result, status, error_message, approval_required, approved_by, approved_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);`,
        [
          data.workflowId,
          data.userId || null,
          data.agentRole,
          data.toolName,
          JSON.stringify(data.inputParams || {}),
          JSON.stringify(data.outputResult || {}),
          data.status,
          data.errorMessage || null,
          data.approvalRequired || false,
          data.approvedBy || null,
          data.approvedBy ? new Date().toISOString() : null,
        ]
      );
    } catch (err: any) {
      console.warn('[AIAssistantService] Failed to record AI workflow log:', err.message);
    }
  }

  /**
   * Main conversational agent handler for Employer and Worker dashboards
   */
  static async handleConversation(params: {
    userId: string;
    role: 'WORKER' | 'EMPLOYER' | 'ADMIN';
    message: string;
    language?: 'en' | 'te' | 'hi';
    contextState?: any;
  }): Promise<AssistantResponse> {
    const lang = params.language || 'en';
    const msg = params.message.trim();
    const lower = msg.toLowerCase();
    const workflowId = `WF-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    await this.logWorkflow({
      workflowId,
      userId: params.userId,
      agentRole: `${params.role}_ASSISTANT`,
      toolName: 'INTERPRET_REQUEST',
      inputParams: { message: msg, language: lang, context: params.contextState },
      status: 'STARTED',
    });

    // ------------------------------------------------------------------------
    // EMPLOYER ASSISTANT
    // ------------------------------------------------------------------------
    if (params.role === 'EMPLOYER') {
      // 1. Check if user is confirming a pending draft action
      if (
        params.contextState?.pendingAction?.type === 'PUBLISH_JOB' &&
        (lower.includes('confirm') ||
          lower.includes('yes') ||
          lower.includes('publish') ||
          lower.includes('ok') ||
          lower.includes('సరే') ||
          lower.includes('ప్రచురించు') ||
          lower.includes('హా'))
      ) {
        return await this.executePublishJob(params.userId, params.contextState.pendingAction.payload, workflowId, lang);
      }

      // 2. Query My Jobs / Status
      if (lower.includes('my jobs') || lower.includes('posted jobs') || lower.includes('నా పనులు')) {
        const myJobs = await JobService.getJobs({ employer_id: params.userId });
        const count = myJobs.length;
        const openCount = myJobs.filter(j => ['OPEN', 'PARTIALLY_FILLED'].includes(j.status)).length;
        
        let text = `You have ${count} posted jobs in total, with ${openCount} currently open for workers.`;
        if (lang === 'te') {
          text = `మీరు మొత్తం ${count} పనులను పోస్ట్ చేసారు, అందులో ${openCount} పనులు ప్రస్తుతం పనివారి కోసం అందుబాటులో ఉన్నాయి.`;
        }
        return { replyText: text, speechText: text, language: lang, dataPayload: myJobs };
      }

      // 3. Query Active Bookings
      if (lower.includes('booking') || lower.includes('who is working') || lower.includes('బుకింగ్')) {
        const bookings = await BookingService.getEmployerBookings(params.userId);
        const active = bookings.filter(b => ['CONFIRMED', 'ACTIVE'].includes(b.status));
        let text = `You currently have ${active.length} active or confirmed bookings.`;
        if (lang === 'te') {
          text = `ప్రస్తుతం మీకు ${active.length} యాక్టివ్ లేదా ధృవీకరించబడిన బుకింగ్‌లు ఉన్నాయి.`;
        }
        return { replyText: text, speechText: text, language: lang, dataPayload: bookings };
      }

      // 4. Job Creation Intent via Natural Speech
      const parsed = await AIJobParser.parse(msg);
      
      // Determine missing critical fields
      const missingFields: string[] = [];
      if (!parsed.wage || parsed.wage <= 0) missingFields.push('wage');
      if (!parsed.workers_needed || parsed.workers_needed <= 0) missingFields.push('workers_needed');
      if (!parsed.location_id && !parsed.location_name) missingFields.push('location');
      if (!parsed.date) missingFields.push('date');

      // If missing critical details, ask clarifying follow-up question
      if (missingFields.length > 0) {
        let question = '';
        if (missingFields.includes('wage')) {
          question = lang === 'te' 
            ? 'ప్రతి కార్మికునికి రోజువారీ వేతనం ఎంత ఇవ్వాలనుకుంటున్నారు?'
            : 'What daily wage (in rupees) are you offering for each worker?';
        } else if (missingFields.includes('workers_needed')) {
          question = lang === 'te'
            ? 'ఈ పని కోసం మీకు ఎంతమంది కార్మికులు అవసరం?'
            : 'How many workers do you need for this job?';
        } else if (missingFields.includes('location')) {
          question = lang === 'te'
            ? 'ఈ పని ఏ ప్రదేశంలో లేదా ఏ నగరంలో జరుగుతుంది?'
            : 'Which location or city is this job located in?';
        } else {
          question = lang === 'te'
            ? 'ఈ పని ఏ తేదీన ప్రారంభం కావాలి?'
            : 'What date should this work start on?';
        }

        await this.logWorkflow({
          workflowId,
          userId: params.userId,
          agentRole: 'EMPLOYER_ASSISTANT',
          toolName: 'ASK_CLARIFICATION',
          inputParams: { missingFields },
          outputResult: { question },
          status: 'COMPLETED',
        });

        return {
          replyText: question,
          speechText: question,
          language: lang,
          missingFields,
          dataPayload: parsed,
        };
      }

      // All fields available: prepare job proposal and require explicit confirmation
      const jobPayload = {
        title: parsed.title,
        category: parsed.category,
        description: parsed.description,
        location_id: parsed.location_id,
        location_name: parsed.location_name,
        workers_needed: parsed.workers_needed,
        date: parsed.date,
        start_time: parsed.start_time || '08:30:00',
        end_time: parsed.end_time || '17:30:00',
        wage: parsed.wage,
        payment_frequency: parsed.payment_frequency || 'DAILY',
        min_experience: parsed.min_experience || 0,
        required_skill_ids: parsed.skills || [],
      };

      let confirmationText = `I have drafted your job: "${parsed.title}" for ${parsed.workers_needed} workers in ${parsed.location_name} on ${parsed.date} at ₹${parsed.wage} per day. Would you like me to publish this job now? Please tap Confirm or say Confirm.`;
      if (lang === 'te') {
        confirmationText = `నేను మీ పని వివరాలను సిద్ధం చేసాను: ${parsed.location_name}లో ${parsed.date}న ${parsed.workers_needed} మంది కార్మికులకు రోజుకు ₹${parsed.wage} వేతనంతో "${parsed.title}". ఈ పనిని ఇప్పుడు ప్రచురించాలా? దయచేసి నిర్ధారించండి (Confirm).`;
      }

      await this.logWorkflow({
        workflowId,
        userId: params.userId,
        agentRole: 'EMPLOYER_ASSISTANT',
        toolName: 'PROPOSE_JOB_PUBLISH',
        inputParams: jobPayload,
        status: 'AWAITING_APPROVAL',
        approvalRequired: true,
      });

      return {
        replyText: confirmationText,
        speechText: confirmationText,
        language: lang,
        actionProposed: {
          type: 'PUBLISH_JOB',
          summary: `${parsed.title} (${parsed.workers_needed} workers, ₹${parsed.wage}/day)`,
          payload: jobPayload,
          requiresConfirmation: true,
        },
        dataPayload: jobPayload,
      };
    }

    // ------------------------------------------------------------------------
    // WORKER ASSISTANT
    // ------------------------------------------------------------------------
    if (params.role === 'WORKER') {
      // 1. Confirm Accept Offer
      if (
        params.contextState?.pendingAction?.type === 'ACCEPT_OFFER' &&
        (lower.includes('confirm') ||
          lower.includes('yes') ||
          lower.includes('accept') ||
          lower.includes('ok') ||
          lower.includes('సరే') ||
          lower.includes('అంగీకరించు'))
      ) {
        return await this.executeAcceptOffer(params.userId, params.contextState.pendingAction.payload.offerId, workflowId, lang);
      }

      // 2. Find Jobs Near Me / Available Jobs Today
      if (
        lower.includes('find jobs') ||
        lower.includes('jobs near me') ||
        lower.includes('available jobs') ||
        lower.includes('construction jobs') ||
        lower.includes('పని వెతకండి') ||
        lower.includes('పనులు')
      ) {
        const matches = await MatchingService.getMatchesForWorker(params.userId);
        if (matches.length === 0) {
          const noJobs = lang === 'te'
            ? 'ప్రస్తుతం మీ ప్రాంతంలో కొత్త పనులు అందుబాటులో లేవు. దయచేసి కొద్ది సమయం తర్వాత మళ్లీ ప్రయత్నించండి.'
            : 'No matching jobs found in your area right now. Please check back soon.';
          return { replyText: noJobs, speechText: noJobs, language: lang };
        }

        const top = matches.slice(0, 3);
        const topJob = top[0];
        let summary = `Found ${matches.length} matching jobs! Top match: "${topJob.title}" in ${topJob.location_name} paying ₹${topJob.wage} on ${topJob.date}.`;
        if (lang === 'te') {
          summary = `మీకు సరిపోయే ${matches.length} పనులు కనుగొనబడ్డాయి! ఉత్తమ పని: ${topJob.location_name}లో ${topJob.date}న రోజుకు ₹${topJob.wage} వేతనంతో "${topJob.title}".`;
        }

        await this.logWorkflow({
          workflowId,
          userId: params.userId,
          agentRole: 'WORKER_ASSISTANT',
          toolName: 'SEARCH_JOBS',
          inputParams: { query: msg },
          outputResult: { totalMatches: matches.length, topJobId: topJob.id },
          status: 'COMPLETED',
        });

        return {
          replyText: summary,
          speechText: summary,
          language: lang,
          dataPayload: top,
        };
      }

      // 3. Booking Status / Schedule
      if (lower.includes('booking') || lower.includes('status') || lower.includes('schedule') || lower.includes('బుకింగ్')) {
        const bookings = await BookingService.getWorkerBookings(params.userId);
        const upcoming = bookings.filter(b => ['CONFIRMED', 'ACTIVE'].includes(b.status));
        if (upcoming.length === 0) {
          const noBookings = lang === 'te'
            ? 'మీకు ప్రస్తుతం ధృవీకరించబడిన బుకింగ్‌లు ఏవీ లేవు.'
            : 'You have no confirmed bookings scheduled at this time.';
          return { replyText: noBookings, speechText: noBookings, language: lang };
        }

        const first = upcoming[0];
        let bookSummary = `You have ${upcoming.length} active booking. Next job: "${first.job_title}" on ${first.date} starting at ${first.start_time?.slice(0, 5)} for ₹${first.wage}.`;
        if (lang === 'te') {
          bookSummary = `మీకు ${upcoming.length} నిర్ధారిత బుకింగ్ ఉంది. తదుపరి పని: ${first.date}న ఉదయం ${first.start_time?.slice(0, 5)} గంటలకు "${first.job_title}", వేతనం ₹${first.wage}.`;
        }
        return { replyText: bookSummary, speechText: bookSummary, language: lang, dataPayload: upcoming };
      }

      // 4. Pending Offers & Accept Offer Request
      if (lower.includes('offer') || lower.includes('accept') || lower.includes('ఆఫర్')) {
        const offersRes = await query(
          `SELECT o.*, j.title as job_title, j.location_id, l.name as location_name
           FROM job_offers o
           JOIN jobs j ON o.job_id = j.id
           LEFT JOIN locations l ON j.location_id = l.id
           WHERE o.worker_id = $1 AND o.status = 'PENDING'
           ORDER BY o.created_at DESC;`,
          [params.userId]
        );

        if ((offersRes.rowCount ?? 0) === 0) {
          const noOffers = lang === 'te'
            ? 'ప్రస్తుతం మీకు పెండింగ్‌లో ఉన్న పని ఆఫర్లు ఏవీ లేవు.'
            : 'You do not have any pending job offers right now.';
          return { replyText: noOffers, speechText: noOffers, language: lang };
        }

        const offer = offersRes.rows[0];
        let promptText = `You have a pending offer for "${offer.job_title}" in ${offer.location_name} paying ₹${offer.wage} on ${offer.date}. Do you want to accept this offer? Please tap or say Confirm to book.`;
        if (lang === 'te') {
          promptText = `మీకు ${offer.location_name}లో ${offer.date}న రోజుకు ₹${offer.wage} వేతనంతో "${offer.job_title}" పని ఆఫర్ ఉంది. మీరు దీనిని అంగీకరించాలనుకుంటున్నారా? బుక్ చేయడానికి నిర్ధారించండి (Confirm).`;
        }

        return {
          replyText: promptText,
          speechText: promptText,
          language: lang,
          actionProposed: {
            type: 'ACCEPT_OFFER',
            summary: `Accept offer for "${offer.job_title}" (₹${offer.wage})`,
            payload: { offerId: offer.id, jobId: offer.job_id },
            requiresConfirmation: true,
          },
          dataPayload: offersRes.rows,
        };
      }
    }

    // Default Friendly Guidance
    const defaultText = lang === 'te'
      ? 'నేను WORKFORCE AI అసిస్టెంట్‌ని. మీరు పనులను వెతకడానికి, వివరాలు వినడానికి, లేదా బుకింగ్ స్థితిని తనిఖీ చేయడానికి నాతో మాట్లాడవచ్చు.'
      : 'I am your WORKFORCE Voice Assistant. You can speak to me to find jobs, read working hours and wages, check booking status, or create new jobs.';
    return {
      replyText: defaultText,
      speechText: defaultText,
      language: lang,
    };
  }

  /**
   * Executes the controlled job publication upon explicit confirmation
   */
  private static async executePublishJob(
    employerId: string,
    payload: any,
    workflowId: string,
    lang: 'en' | 'te' | 'hi'
  ): Promise<AssistantResponse> {
    try {
      const created = await JobService.createJob(employerId, payload);
      const successText = lang === 'te'
        ? `మీ పని "${created.title}" విజయవంతంగా ప్రచురించబడింది! అర్హులైన పనివారికి ఆఫర్లు అందుబాటులోకి వచ్చాయి.`
        : `Your job "${created.title}" has been successfully published to the live marketplace! Relevant workers can now view and match.`;

      await this.logWorkflow({
        workflowId,
        userId: employerId,
        agentRole: 'EMPLOYER_ASSISTANT',
        toolName: 'EXECUTE_PUBLISH_JOB',
        inputParams: payload,
        outputResult: { jobId: created.id },
        status: 'COMPLETED',
        approvedBy: employerId,
      });

      return {
        replyText: successText,
        speechText: successText,
        language: lang,
        dataPayload: created,
      };
    } catch (err: any) {
      const errorText = `Failed to publish job: ${err.message}`;
      await this.logWorkflow({
        workflowId,
        userId: employerId,
        agentRole: 'EMPLOYER_ASSISTANT',
        toolName: 'EXECUTE_PUBLISH_JOB',
        inputParams: payload,
        status: 'FAILED',
        errorMessage: err.message,
      });
      return { replyText: errorText, speechText: errorText, language: lang };
    }
  }

  /**
   * Executes offer acceptance upon explicit worker confirmation
   */
  private static async executeAcceptOffer(
    workerId: string,
    offerId: string,
    workflowId: string,
    lang: 'en' | 'te' | 'hi'
  ): Promise<AssistantResponse> {
    try {
      const booking = await OfferService.acceptOffer(offerId, workerId);
      const successText = lang === 'te'
        ? 'మీ బుకింగ్ విజయవంతంగా నిర్ధారించబడింది! యజమానికి నోటిఫికేషన్ పంపబడింది.'
        : 'Your booking has been successfully confirmed! Employer notified.';

      await this.logWorkflow({
        workflowId,
        userId: workerId,
        agentRole: 'WORKER_ASSISTANT',
        toolName: 'EXECUTE_ACCEPT_OFFER',
        inputParams: { offerId },
        outputResult: { bookingId: booking.booking?.id },
        status: 'COMPLETED',
        approvedBy: workerId,
      });

      return {
        replyText: successText,
        speechText: successText,
        language: lang,
        dataPayload: booking,
      };
    } catch (err: any) {
      const errorText = `Failed to accept offer: ${err.message}`;
      await this.logWorkflow({
        workflowId,
        userId: workerId,
        agentRole: 'WORKER_ASSISTANT',
        toolName: 'EXECUTE_ACCEPT_OFFER',
        inputParams: { offerId },
        status: 'FAILED',
        errorMessage: err.message,
      });
      return { replyText: errorText, speechText: errorText, language: lang };
    }
  }
}
