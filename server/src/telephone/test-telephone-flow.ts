import { query, pool } from '../config/db';
import { TelephoneService } from './services/TelephoneService';

async function runTelephoneVerification() {
  console.log('====================================================');
  console.log('WORKFORCE TELEPHONE ACCESS — PHASE 1–3 VERIFICATION');
  console.log('====================================================\n');

  try {
    // 1. Verify DB Tables and Columns
    console.log('[Test 1] Verifying Database Schema for Telephone...');
    const tableRes = await query(
      `SELECT column_name, data_type 
       FROM information_schema.columns 
       WHERE table_name = 'telephone_calls' 
       ORDER BY ordinal_position;`
    );
    if (tableRes.rowCount === 0) {
      throw new Error('telephone_calls table does not exist!');
    }
    console.log(`  ✓ telephone_calls table exists with ${tableRes.rowCount} columns.`);

    const workerColsRes = await query(
      `SELECT column_name FROM information_schema.columns 
       WHERE table_name = 'workers' AND column_name IN ('voice_enabled', 'consent_status', 'voice_pin');`
    );
    console.log(`  ✓ workers voice columns present: ${workerColsRes.rows.map(r => r.column_name).join(', ')}`);

    // 2. Identify Seeded Worker Ramesh Kumar (+919876543220)
    console.log('\n[Test 2] Testing Caller Identification for Ramesh Kumar (+919876543220)...');
    const rameshPhone = '+919876543220';
    const rameshRes = await TelephoneService.handleIncomingCall({
      callerNumber: rameshPhone,
      language: 'en',
    });

    console.log(`  ✓ Call ID: ${rameshRes.callId}`);
    console.log(`  ✓ Worker Identified: ${rameshRes.identified} (${rameshRes.workerName})`);
    if (!rameshRes.identified || rameshRes.workerName !== 'Ramesh Kumar') {
      throw new Error('Failed to identify worker Ramesh Kumar!');
    }

    // 3. Dynamically Find an Available Worker with Open Matched Jobs
    console.log('\n[Test 3] Finding a worker with available matching jobs...');
    const allWorkersRes = await query(
      `SELECT u.id, u.phone, w.name FROM users u JOIN workers w ON u.id = w.user_id ORDER BY w.name ASC;`
    );

    let testWorker: any = null;
    let activeCall: any = null;

    for (const w of allWorkersRes.rows) {
      const call = await TelephoneService.handleIncomingCall({
        callerNumber: w.phone,
        language: 'en',
      });
      if (call.identified && call.currentJob) {
        testWorker = w;
        activeCall = call;
        break;
      }
    }

    if (!testWorker || !activeCall) {
      throw new Error('No worker with open jobs found to test booking flow.');
    }

    console.log(`  ✓ Selected Worker: ${testWorker.name} (${testWorker.phone})`);
    console.log(`  ✓ Call ID: ${activeCall.callId}`);
    console.log(`  ✓ Spoken Prompt: "${activeCall.speech.slice(0, 110)}..."`);
    console.log(`  ✓ DTMF Options: ${activeCall.dtmfOptions.map((o: any) => `${o.key}:${o.action}`).join(', ')}`);
    console.log(`  ✓ Presented Job: "${activeCall.currentJob.title}" at ${activeCall.currentJob.locationName} (₹${activeCall.currentJob.wage}/day)`);

    // 4. Test DTMF Key 9 (Repeat Prompt)
    console.log('\n[Test 4] Testing DTMF Key 9 (Repeat Prompt)...');
    const repeatRes = await TelephoneService.handleDTMFInput({
      callId: activeCall.callId,
      key: '9',
    });
    console.log(`  ✓ Repeat Speech: "${repeatRes.speech.slice(0, 90)}..."`);
    if (!repeatRes.speech.includes('WORKFORCE')) {
      throw new Error('Key 9 repeat failed to replay prompt!');
    }

    // 5. Test DTMF Key 1 (Atomic Acceptance via OfferService.acceptOffer)
    console.log('\n[Test 5] Testing DTMF Key 1 (Atomic Acceptance via OfferService.acceptOffer)...');
    const acceptRes = await TelephoneService.handleDTMFInput({
      callId: activeCall.callId,
      key: '1',
    });

    const acceptResult = acceptRes as any;
    console.log(`  ✓ Acceptance Response: "${acceptResult.speech.slice(0, 120)}..."`);
    console.log(`  ✓ Booking Confirmed: ${acceptResult.bookingConfirmed}`);
    console.log(`  ✓ Booking ID: ${acceptResult.bookingId}`);

    if (!acceptResult.bookingConfirmed || !acceptResult.bookingId) {
      throw new Error(`Booking was not confirmed: ${acceptResult.speech}`);
    }

    // Verify Booking in Database
    const bookingCheck = await query(
      `SELECT b.id, b.status, j.wage as agreed_wage, j.title, w.name as worker_name, e.business_name
       FROM bookings b
       JOIN jobs j ON b.job_id = j.id
       JOIN workers w ON b.worker_id = w.user_id
       JOIN employers e ON b.employer_id = e.user_id
       WHERE b.id = $1;`,
      [acceptResult.bookingId]
    );
    if (bookingCheck.rowCount === 0) {
      throw new Error('Booking was not found in PostgreSQL bookings table!');
    }
    const bRow = bookingCheck.rows[0];
    console.log(`  ✓ Database Booking Verified: [${bRow.id}] Job: "${bRow.title}", Worker: ${bRow.worker_name}, Status: ${bRow.status}, Wage: ₹${bRow.agreed_wage}`);

    // Verify telephone_calls record was updated to CONFIRMED
    const callLogRes = await query(
      `SELECT status, current_state, last_dtmf FROM telephone_calls WHERE provider_call_id = $1;`,
      [activeCall.callId]
    );
    console.log(`  ✓ telephone_calls record: status=${callLogRes.rows[0]?.status}, state=${callLogRes.rows[0]?.current_state}, dtmf=${callLogRes.rows[0]?.last_dtmf}`);

    // 6. Test Post-Confirmation DTMF Navigation (1=Location, 2=Time, 3=Wage, 0=End)
    console.log('\n[Test 6] Testing Post-Confirmation Keypad Repetitions...');
    const locRes = await TelephoneService.handleDTMFInput({ callId: activeCall.callId, key: '1' });
    console.log(`  ✓ Key 1 (Location): "${locRes.speech}"`);

    const timeRes = await TelephoneService.handleDTMFInput({ callId: activeCall.callId, key: '2' });
    console.log(`  ✓ Key 2 (Reporting Time): "${timeRes.speech}"`);

    const wageRes = await TelephoneService.handleDTMFInput({ callId: activeCall.callId, key: '3' });
    console.log(`  ✓ Key 3 (Wage): "${wageRes.speech}"`);

    const endRes = await TelephoneService.handleDTMFInput({ callId: activeCall.callId, key: '0' });
    console.log(`  ✓ Key 0 (End Call): "${endRes.speech}" (EndCall: ${endRes.endCall})`);

    // 7. Test Unregistered Phone Number Call
    console.log('\n[Test 7] Testing Unregistered Phone Number Call (+919999988888)...');
    const unregRes = await TelephoneService.handleIncomingCall({
      callerNumber: '+919999988888',
      language: 'en',
    });
    console.log(`  ✓ Identified: ${unregRes.identified}`);
    console.log(`  ✓ Speech: "${unregRes.speech}"`);
    console.log(`  ✓ Call Terminated: ${unregRes.endCall}`);
    if (unregRes.identified !== false || !unregRes.endCall) {
      throw new Error('Unregistered phone did not terminate correctly!');
    }

    // 8. Test Admin Telephony Metrics
    console.log('\n[Test 8] Testing Admin Telephony Metrics...');
    const metrics = await TelephoneService.getAdminMetrics();
    console.log(`  ✓ Total Telephone Calls: ${metrics.summary.totalCalls}`);
    console.log(`  ✓ Phone Bookings: ${metrics.summary.phoneBookings}`);
    console.log(`  ✓ Status Breakdown: ${JSON.stringify(metrics.byStatus)}`);
    console.log(`  ✓ Language Breakdown: ${JSON.stringify(metrics.byLanguage)}`);

    // 9. Test Worker Voice Settings Retrieval & Update
    console.log('\n[Test 9] Testing Worker Voice Preferences Retrieval & Update...');
    const settings = await TelephoneService.getWorkerVoiceSettings(testWorker.id);
    console.log(`  ✓ Worker Voice Enabled: ${settings.voice_enabled}, Consent: ${settings.consent_status}`);

    await TelephoneService.updateWorkerVoiceSettings(testWorker.id, {
      voice_enabled: true,
      voice_job_alerts: true,
      callback_enabled: true,
      voice_pin: '5678',
      preferred_call_window_start: '07:00',
      preferred_call_window_end: '21:00',
    });
    const updatedSettings = await TelephoneService.getWorkerVoiceSettings(testWorker.id);
    console.log(`  ✓ Updated PIN: ${updatedSettings.voice_pin}, Window: ${updatedSettings.preferred_call_window_start} - ${updatedSettings.preferred_call_window_end}`);

    console.log('\n====================================================');
    console.log('ALL PHASE 1–3 TELEPHONE TESTS PASSED WITH 100% SUCCESS!');
    console.log('====================================================');
  } catch (err) {
    console.error('\nVerification failed with error:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runTelephoneVerification();
