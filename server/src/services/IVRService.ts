import { query } from '../config/db';
import { BookingService } from './BookingService';
import { OfferService } from './OfferService';
import { PaymentService } from './PaymentService';

export interface IVRPrompt {
  text: string;
  options: Array<{ key: string; label: string; action: string }>;
  offerId?: string;
}

export class IVRService {
  /**
   * Generates localized IVR voice prompt and keypad actions
   */
  static async getSessionPrompt(
    workerId: string,
    lang: 'en' | 'te' | 'hi' = 'en'
  ): Promise<IVRPrompt> {
    // 1. Check for pending offers first
    const offersRes = await query(
      `SELECT jo.*, j.title, j.wage, l.name as location_name
       FROM job_offers jo
       JOIN jobs j ON jo.job_id = j.id
       LEFT JOIN locations l ON j.location_id = l.id
       WHERE jo.worker_id = $1 AND jo.status = 'PENDING'
       ORDER BY jo.created_at DESC LIMIT 1;`,
      [workerId]
    );

    if (offersRes.rowCount && offersRes.rowCount > 0) {
      const offer = offersRes.rows[0];
      if (lang === 'te') {
        return {
          text: `నమస్కారం. వర్క్‌ఫోర్స్ కొత్త పని అవకాశం: ${offer.title}, ${offer.location_name || 'తెలంగాణ'}. రోజుకు వేతనం ₹${offer.wage}. ఈ పనిని అంగీకరించడానికి 1 నొక్కండి. తిరస్కరించడానికి 2 నొక్కండి.`,
          options: [
            { key: '1', label: '1: పనిని అంగీకరించు (Accept)', action: 'ACCEPT_OFFER' },
            { key: '2', label: '2: తిరస్కరించు (Reject)', action: 'REJECT_OFFER' },
            { key: '9', label: '9: మళ్ళీ వినండి (Repeat)', action: 'REPEAT' },
            { key: '0', label: '0: కాల్ ముగించు (End)', action: 'END' },
          ],
          offerId: offer.id,
        };
      } else if (lang === 'hi') {
        return {
          text: `नमस्ते। वर्कफ़ोर्स नया काम का अवसर: ${offer.title}, ${offer.location_name || 'स्थान'}. दैनिक मजदूरी ₹${offer.wage}. इस काम को स्वीकार करने के लिए 1 दबाएं। अस्वीकार करने के लिए 2 दबाएं।`,
          options: [
            { key: '1', label: '1: स्वीकार करें (Accept)', action: 'ACCEPT_OFFER' },
            { key: '2', label: '2: अस्वीकार करें (Reject)', action: 'REJECT_OFFER' },
            { key: '9', label: '9: दोहराएं (Repeat)', action: 'REPEAT' },
            { key: '0', label: '0: कॉल समाप्त (End)', action: 'END' },
          ],
          offerId: offer.id,
        };
      } else {
        return {
          text: `Welcome to WORKFORCE. New Job Opportunity: ${offer.title} at ${offer.location_name || 'Location'}. Pay is ₹${offer.wage} per day. Press 1 to Accept. Press 2 to Reject.`,
          options: [
            { key: '1', label: '1: Accept Job Offer', action: 'ACCEPT_OFFER' },
            { key: '2', label: '2: Reject Job Offer', action: 'REJECT_OFFER' },
            { key: '9', label: '9: Repeat Options', action: 'REPEAT' },
            { key: '0', label: '0: End Call', action: 'END' },
          ],
          offerId: offer.id,
        };
      }
    }

    // Default Main Menu if no pending offers
    if (lang === 'te') {
      return {
        text: 'వర్క్‌ఫోర్స్ స్వయంసేవ మెను: మీ ప్రస్తుత పనుల వివరాలకు 3 నొక్కండి. మీ చెల్లింపుల వివరాలకు 4 నొక్కండి. కాల్ ముగించడానికి 0 నొక్కండి.',
        options: [
          { key: '3', label: '3: ప్రస్తుత పనులు (Active Jobs)', action: 'VIEW_ACTIVE' },
          { key: '4', label: '4: చెల్లింపులు (Payments)', action: 'VIEW_PAYMENTS' },
          { key: '9', label: '9: మళ్ళీ వినండి (Repeat)', action: 'REPEAT' },
          { key: '0', label: '0: కాల్ ముగించు (End)', action: 'END' },
        ],
      };
    } else if (lang === 'hi') {
      return {
        text: 'वर्कफ़ोर्स मुख्य मेनू: अपने सक्रिय कार्यों के लिए 3 दबाएं। भुगतान विवरण के लिए 4 दबाएं। कॉल समाप्त करने के लिए 0 दबाएं।',
        options: [
          { key: '3', label: '3: सक्रिय कार्य (Active Jobs)', action: 'VIEW_ACTIVE' },
          { key: '4', label: '4: भुगतान (Payments)', action: 'VIEW_PAYMENTS' },
          { key: '9', label: '9: दोहराएं (Repeat)', action: 'REPEAT' },
          { key: '0', label: '0: कॉल समाप्त (End)', action: 'END' },
        ],
      };
    } else {
      return {
        text: 'WORKFORCE Voice Portal. For your active confirmed jobs, press 3. For payment records, press 4. To repeat, press 9. To end call, press 0.',
        options: [
          { key: '3', label: '3: Active Bookings', action: 'VIEW_ACTIVE' },
          { key: '4', label: '4: Payment Records', action: 'VIEW_PAYMENTS' },
          { key: '9', label: '9: Repeat Options', action: 'REPEAT' },
          { key: '0', label: '0: End Call', action: 'END' },
        ],
      };
    }
  }

  /**
   * Handles Keypad Input (DTMF tone simulation)
   */
  static async handleKeypadInput(data: {
    worker_id: string;
    key: string;
    offer_id?: string;
    lang?: 'en' | 'te' | 'hi';
  }) {
    const lang = data.lang || 'en';
    let resultMessage = '';
    let success = true;

    if (data.key === '1' && data.offer_id) {
      // Execute the EXACT same backend offer acceptance workflow!
      try {
        await OfferService.acceptOffer(data.offer_id, data.worker_id);
        resultMessage =
          lang === 'te'
            ? 'పని విజయవంతంగా ధృవీకరించబడింది!'
            : lang === 'hi'
            ? 'काम सफलतापूर्वक स्वीकार कर लिया गया!'
            : 'Job offer successfully accepted! Booking confirmed.';
      } catch (err: any) {
        success = false;
        resultMessage = err.message;
      }
    } else if (data.key === '2' && data.offer_id) {
      // Execute the EXACT same backend rejection workflow!
      try {
        await OfferService.rejectOffer(data.offer_id, data.worker_id);
        resultMessage =
          lang === 'te'
            ? 'ఆఫర్ తిరస్కరించబడింది.'
            : lang === 'hi'
            ? 'ऑफ़र अस्वीकार कर दिया गया।'
            : 'Job offer declined.';
      } catch (err: any) {
        success = false;
        resultMessage = err.message;
      }
    } else if (data.key === '3') {
      const bookings = await BookingService.getWorkerBookings(data.worker_id);
      const active = bookings.filter((b) => ['CONFIRMED', 'ACTIVE'].includes(b.status));
      resultMessage =
        active.length > 0
          ? `You have ${active.length} active or upcoming booking(s): "${active[0].job_title}" on ${active[0].date}.`
          : 'You currently have no active bookings.';
    } else if (data.key === '4') {
      const payments = await PaymentService.getPaymentsForUser(data.worker_id, 'WORKER');
      resultMessage =
        payments.length > 0
          ? `Total recorded payments: ${payments.length}. Latest: ₹${payments[0].amount} (${payments[0].status}).`
          : 'No payment records found.';
    } else if (data.key === '9') {
      resultMessage = 'Prompt repeated.';
    } else if (data.key === '0') {
      resultMessage = 'Call ended. Thank you for using WORKFORCE IVR.';
    } else {
      resultMessage = 'Invalid key pressed.';
      success = false;
    }

    // Persist in ivr_sessions table
    await query(
      `INSERT INTO ivr_sessions (worker_id, session_code, action, result, transcript)
       VALUES ($1, $2, $3, $4, $5);`,
      [
        data.worker_id,
        `IVR-${Date.now()}`,
        `KEY_${data.key}`,
        success ? 'SUCCESS' : 'FAILURE',
        JSON.stringify({ key: data.key, offer_id: data.offer_id, message: resultMessage }),
      ]
    );

    const nextPrompt = await this.getSessionPrompt(data.worker_id, lang);
    return {
      success,
      key: data.key,
      message: resultMessage,
      next_prompt: nextPrompt,
    };
  }
}
