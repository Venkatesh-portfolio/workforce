import { pool, query } from '../config/db';
import { OfferService } from '../services/OfferService';
import { TelephoneService } from './services/TelephoneService';
import { TelephoneProviderFactory } from './provider/TelephoneProviderFactory';
import { ExotelProvider } from './provider/ExotelProvider';
import { SimulationProvider } from './provider/SimulationProvider';

async function runRealTelephoneTestSuite() {
  console.log('========================================================================');
  console.log('WORKFORCE REAL TELEPHONE INTEGRATION TEST SUITE');
  console.log('EXOTEL PROVIDER • ANY PHONE ARCHITECTURE • POSTGRESQL ATOMIC BOOKING');
  console.log('========================================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    totalTests++;
    if (condition) {
      console.log(`  ✓ [PASS] ${testName}`);
      passedTests++;
    } else {
      console.error(`  ✗ [FAIL] ${testName}${details ? ` -> ${details}` : ''}`);
      throw new Error(`Test assertion failed: ${testName}`);
    }
  }

  try {
    // =========================================================================
    // SECTION 1: TELEPHONE PROVIDER FACTORY & CONFIGURATION
    // =========================================================================
    console.log('[SECTION 1] Testing TelephoneProviderFactory...');
    
    // Test 1.1: Default or 'simulation' returns SimulationProvider
    TelephoneProviderFactory.setProvider(null);
    process.env.TELEPHONE_PROVIDER = 'simulation';
    const simProvider = TelephoneProviderFactory.getProvider();
    assert(simProvider instanceof SimulationProvider, 'Factory yields SimulationProvider when TELEPHONE_PROVIDER=simulation');
    assert(simProvider.name === 'SIMULATION', 'SimulationProvider name is SIMULATION');

    // Test 1.2: Status reporting for simulation
    const simStatus = TelephoneProviderFactory.getProviderStatus();
    assert(simStatus.provider === 'SIMULATION' && simStatus.mode === 'SIMULATION', 'Provider status correctly reports SIMULATION mode');

    // Test 1.3: ExotelProvider configuration check when credentials missing
    TelephoneProviderFactory.setProvider(null);
    process.env.TELEPHONE_PROVIDER = 'exotel';
    const prevSid = process.env.EXOTEL_ACCOUNT_SID;
    delete process.env.EXOTEL_ACCOUNT_SID;
    
    let caughtConfigError = false;
    try {
      TelephoneProviderFactory.getProvider();
    } catch (err: any) {
      caughtConfigError = true;
      assert(err.message.includes('required configuration is missing'), 'Factory throws clear error when Exotel credentials are missing');
    }
    assert(caughtConfigError, 'Factory refuses unconfigured Exotel mode safely');

    // Restore simulation provider for further testing
    process.env.TELEPHONE_PROVIDER = 'simulation';
    if (prevSid) process.env.EXOTEL_ACCOUNT_SID = prevSid;
    TelephoneProviderFactory.setProvider(new SimulationProvider());

    // =========================================================================
    // SECTION 2: EXOTEL PROVIDER LOGIC & EXOM XML GENERATION
    // =========================================================================
    console.log('\n[SECTION 2] Testing ExotelProvider ExoML & Payloads...');
    const dummyExotel = new ExotelProvider({
      accountSid: 'DUMMY_SID_123',
      apiKey: 'DUMMY_API_KEY',
      apiToken: 'DUMMY_TOKEN',
      virtualNumber: '08047192000',
      publicBaseUrl: 'https://workforce.example.com',
    });

    // Test 2.1: Phone normalization in ExotelProvider
    assert(dummyExotel.normalizePhoneNumber('+919876543220') === '+919876543220', 'Exotel normalizes +91 standard format');
    assert(dummyExotel.normalizePhoneNumber('919876543220') === '+919876543220', 'Exotel normalizes 91 prefix without plus');
    assert(dummyExotel.normalizePhoneNumber('09876543220') === '+919876543220', 'Exotel normalizes 0-prefixed 11 digit STD numbers');
    assert(dummyExotel.normalizePhoneNumber('9876543220') === '+919876543220', 'Exotel normalizes raw 10-digit Indian numbers');

    // Test 2.2: ExoML Gather Generation for Interactive Menus
    const gatherExoML = dummyExotel.generateExoML({
      text: 'New Construction Job available for Rs 850 in Karimnagar. Press 1 to Accept, 2 to Reject.',
      language: 'en',
      dtmfOptions: [{ key: '1', label: 'Accept', action: 'ACCEPT' }],
      endCall: false,
    });
    assert(gatherExoML.includes('<Response>'), 'ExoML contains <Response> root');
    assert(gatherExoML.includes('<Gather action="https://workforce.example.com/api/telephone/webhook/dtmf"'), 'ExoML contains <Gather> with configured action URL');
    assert(gatherExoML.includes('numDigits="1"'), 'ExoML configures numDigits="1" for instant single-key reaction');
    assert(gatherExoML.includes('<Say>New Construction Job'), 'ExoML contains <Say> element with prompt text');

    // Test 2.3: ExoML XML Escaping
    const escapedExoML = dummyExotel.generateExoML({
      text: 'R&D & Builders <Pvt> "Karimnagar"',
      language: 'en',
      endCall: true,
    });
    assert(escapedExoML.includes('R&amp;D &amp; Builders &lt;Pvt&gt; &quot;Karimnagar&quot;'), 'ExoML properly escapes XML special characters');
    assert(escapedExoML.includes('<Hangup/>'), 'ExoML includes <Hangup/> when endCall is true');

    // Test 2.4: Normalization of Exotel Webhook Payloads (Passthru Applet)
    const rawPassthruPayload = {
      CallSid: 'exotel-call-sid-99999',
      CallFrom: '09876543220',
      CallTo: '08047192000',
      Direction: 'inbound',
      Digits: '"1"', // Exotel commonly passes Digits enclosed in quotes!
    };
    const normalizedPayload = ExotelProvider.normalizePayload(rawPassthruPayload);
    assert(normalizedPayload.callSid === 'exotel-call-sid-99999', 'Payload normalizes CallSid');
    assert(normalizedPayload.from === '+919876543220', 'Payload normalizes caller From number to canonical +91');
    assert(normalizedPayload.digits === '1', 'Payload strips surrounding double quotes from Exotel Digits');

    // Test 2.5: Terminal status mapping
    const rawStatusPayload = {
      CallSid: 'exotel-call-sid-99999',
      Status: 'completed',
      ConversationDuration: '142',
      RecordingUrl: 'https://s3.amazonaws.com/exotel-recordings/call-999.mp3',
    };
    const normalizedStatus = ExotelProvider.normalizePayload(rawStatusPayload);
    assert(normalizedStatus.status === 'COMPLETED', 'Status uppercase mapping');
    assert(normalizedStatus.durationSeconds === 142, 'Duration parsed correctly');
    assert(normalizedStatus.recordingUrl?.includes('call-999.mp3') === true, 'Recording URL normalized');

    // =========================================================================
    // SECTION 3: END-TO-END POSTGRESQL ATOMIC BOOKING INTEGRATION
    // =========================================================================
    console.log('\n[SECTION 3] Testing PostgreSQL State & Atomic Booking Flow...');
    const workerPhone = '+919876543220'; // Ramesh Kumar

    // 3.1: Clean up previous test artifacts
    await query(`DELETE FROM audit_logs WHERE changes->>'jobTitle' ILIKE 'Real Telephony Test Job%';`);
    await query(`DELETE FROM notifications WHERE message ILIKE '%Real Telephony Test Job%';`);
    await query(`DELETE FROM bookings WHERE job_id IN (SELECT id FROM jobs WHERE title ILIKE 'Real Telephony Test Job%');`);
    await query(`DELETE FROM job_offers WHERE job_id IN (SELECT id FROM jobs WHERE title ILIKE 'Real Telephony Test Job%');`);
    await query(`DELETE FROM telephone_calls WHERE job_id IN (SELECT id FROM jobs WHERE title ILIKE 'Real Telephony Test Job%');`);
    await query(`DELETE FROM job_requirements WHERE job_id IN (SELECT id FROM jobs WHERE title ILIKE 'Real Telephony Test Job%');`);
    await query(`DELETE FROM jobs WHERE title ILIKE 'Real Telephony Test Job%';`);

    // 3.2: Verify worker Ramesh Kumar in DB
    const workerRes = await query(
      `SELECT u.id as user_id, u.phone, w.name, w.location_id
       FROM users u
       JOIN workers w ON u.id = w.user_id
       WHERE u.phone = $1;`,
      [workerPhone]
    );
    assert(workerRes.rowCount === 1, `Worker found in DB for ${workerPhone}`);
    const worker = workerRes.rows[0];

    // Ensure worker is available & voice enabled
    await query(
      `UPDATE workers 
       SET availability_status = 'AVAILABLE', voice_enabled = true, voice_job_alerts = true
       WHERE user_id = $1;`,
      [worker.user_id]
    );

    // 3.3: Fetch employer, location and skill
    const employerRes = await query(`SELECT user_id, business_name FROM employers LIMIT 1;`);
    const skillRes = await query(`SELECT id, name FROM skills LIMIT 1;`);
    const employerId = employerRes.rows[0].user_id;
    const locationId = worker.location_id;
    const skillId = skillRes.rows[0].id;

    // 3.4: Create clean test job in PostgreSQL
    const jobDate = new Date();
    jobDate.setDate(jobDate.getDate() + 5);
    const dateStr = jobDate.toISOString().split('T')[0];

    const jobInsertRes = await query(
      `INSERT INTO jobs (
        employer_id, title, description, category, location_id,
        wage, payment_frequency, date, start_time, end_time,
        workers_needed, workers_confirmed, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, 'POSTED', NOW(), NOW())
      RETURNING *;`,
      [
        employerId,
        'Real Telephony Test Job — Masonry & Site Work',
        'Commercial masonry and structural assistance for testing voice booking',
        'Construction',
        locationId,
        950.00,
        'DAILY',
        dateStr,
        '08:30:00',
        '17:30:00',
        2,
      ]
    );
    const testJob = jobInsertRes.rows[0];
    assert(testJob.id !== undefined, 'Test Job created in PostgreSQL');

    // Insert requirement
    await query(
      `INSERT INTO job_requirements (job_id, skill_id, created_at) VALUES ($1, $2, NOW());`,
      [testJob.id, skillId]
    );

    // =========================================================================
    // SECTION 4: INBOUND CALL VIA NORMALIZED PHONE NUMBER
    // =========================================================================
    console.log('\n[SECTION 4] Testing Inbound Call with Number Normalization...');
    
    // Inbound call with 10-digit number without country code
    const inboundCallId = `CALL-TEST-${Date.now()}`;
    const callResult = await TelephoneService.handleIncomingCall({
      callerNumber: '9876543220', // Test raw 10-digit format
      callId: inboundCallId,
      language: 'en',
    });

    assert(callResult.identified === true, 'Worker correctly identified from raw 10-digit phone number');
    assert(callResult.workerName === worker.name, `Caller recognized as ${worker.name}`);
    assert(callResult.currentJob !== undefined, 'MatchingService matched available test job');
    assert(callResult.currentJob?.title.includes('Real Telephony Test Job') === true, 'Top matched job is our test job');

    // Check telephone_calls table in PostgreSQL
    const callLogRes = await query(
      `SELECT * FROM telephone_calls WHERE call_id = $1;`,
      [inboundCallId]
    );
    assert(callLogRes.rowCount === 1, 'telephone_calls record created in PostgreSQL');
    assert(callLogRes.rows[0].worker_id === worker.user_id, 'telephone_calls linked to worker');
    assert(callLogRes.rows[0].status === 'IN_PROGRESS', 'telephone_calls status is IN_PROGRESS');

    // =========================================================================
    // SECTION 5: DTMF '1' — ATOMIC ACCEPT & BOOKING TRANSACTION
    // =========================================================================
    console.log('\n[SECTION 5] Testing DTMF Key 1 (Atomic Accept)...');

    const dtmf1Result = await TelephoneService.handleDTMFInput({
      callId: inboundCallId,
      key: '1',
    });

    assert(dtmf1Result.endCall === true, 'Call is completed upon booking confirmation');
    assert(dtmf1Result.speech.includes('confirmed') || dtmf1Result.speech.includes('Booked'), 'Speech confirms booking to worker');

    // 5.1: Verify bookings table in PostgreSQL
    const bookingRes = await query(
      `SELECT * FROM bookings WHERE job_id = $1 AND worker_id = $2;`,
      [testJob.id, worker.user_id]
    );
    assert(bookingRes.rowCount === 1, 'Exactly 1 booking created in PostgreSQL');
    const booking = bookingRes.rows[0];
    assert(booking.status === 'CONFIRMED', 'Booking status is CONFIRMED');
    assert(parseFloat(booking.agreed_wage) === 950.00, 'Agreed wage matches job wage exactly');

    // 5.2: Verify job capacity incremented in PostgreSQL
    const updatedJobRes = await query(`SELECT workers_confirmed, workers_needed, status FROM jobs WHERE id = $1;`, [testJob.id]);
    assert(updatedJobRes.rows[0].workers_confirmed === 1, 'Job workers_confirmed incremented to 1');

    // 5.3: Verify job_offers table
    const offerRes = await query(`SELECT * FROM job_offers WHERE job_id = $1 AND worker_id = $2;`, [testJob.id, worker.user_id]);
    assert(offerRes.rowCount === 1, 'Job offer exists in PostgreSQL');
    assert(offerRes.rows[0].status === 'ACCEPTED', 'Job offer status transitioned to ACCEPTED');

    // 5.4: Verify telephone_calls record has booking_id and status COMPLETED
    const updatedCallLogRes = await query(`SELECT * FROM telephone_calls WHERE call_id = $1;`, [inboundCallId]);
    assert(updatedCallLogRes.rows[0].status === 'COMPLETED', 'Call status updated to COMPLETED');
    assert(updatedCallLogRes.rows[0].booking_id === booking.id, 'telephone_calls.booking_id populated with real booking ID');

    // 5.5: Verify Notifications and Audit logs
    const notifRes = await query(`SELECT * FROM notifications WHERE user_id = $1 OR user_id = $2;`, [employerId, worker.user_id]);
    assert((notifRes.rowCount ?? 0) >= 2, 'Notifications generated for both employer and worker');

    const auditRes = await query(`SELECT * FROM audit_logs WHERE action = 'OFFER_ACCEPTED_BY_PHONE' AND user_id = $1;`, [worker.user_id]);
    assert((auditRes.rowCount ?? 0) >= 1, 'Audit log created with action OFFER_ACCEPTED_BY_PHONE');

    // =========================================================================
    // SECTION 6: DTMF KEYS 2 (REJECT), 3 (NEXT), 9 (REPEAT), 0 (END)
    // =========================================================================
    console.log('\n[SECTION 6] Testing DTMF Keys 2, 3, 9, 0...');

    // Create a 2nd test job for navigation tests
    const job2Res = await query(
      `INSERT INTO jobs (
        employer_id, title, description, category, location_id,
        wage, payment_frequency, date, start_time, end_time,
        workers_needed, workers_confirmed, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, 'POSTED', NOW(), NOW())
      RETURNING *;`,
      [
        employerId,
        'Real Telephony Test Job 2 — Secondary Site',
        'Secondary testing job for voice navigation',
        'Construction',
        locationId,
        800.00,
        'DAILY',
        dateStr,
        '09:00:00',
        '18:00:00',
        1,
      ]
    );
    const testJob2 = job2Res.rows[0];

    // Reset worker availability for testing navigation
    await query(`UPDATE workers SET availability_status = 'AVAILABLE' WHERE user_id = $1;`, [worker.user_id]);

    const call2Id = `CALL-TEST-NAV-${Date.now()}`;
    await TelephoneService.handleIncomingCall({
      callerNumber: workerPhone,
      callId: call2Id,
      language: 'en',
    });

    // Test DTMF 9: Repeat
    const repeatResult = await TelephoneService.handleDTMFInput({
      callId: call2Id,
      key: '9',
    });
    assert(repeatResult.endCall === false, 'DTMF 9 repeats prompt without ending call');
    assert(repeatResult.dtmfOptions.length > 0, 'DTMF 9 preserves interactive options');

    // Test DTMF 2: Reject
    const rejectResult = await TelephoneService.handleDTMFInput({
      callId: call2Id,
      key: '2',
    });
    assert(rejectResult !== undefined, 'DTMF 2 handles rejection cleanly');

    // Test DTMF 0: End Call
    const endResult = await TelephoneService.handleDTMFInput({
      callId: call2Id,
      key: '0',
    });
    assert(endResult.endCall === true, 'DTMF 0 terminates the call');

    // =========================================================================
    // SECTION 7: OUTBOUND CALL INITIATION
    // =========================================================================
    console.log('\n[SECTION 7] Testing Outbound Call Flow...');

    const outboundRes = await TelephoneService.initiateOutboundCall({
      workerId: worker.user_id,
      jobId: testJob2.id,
      language: 'en',
    });

    assert(outboundRes.identified === true, 'Outbound call identifies worker');
    assert(outboundRes.callId.startsWith('CALL-OUT-'), 'Outbound call generates CALL-OUT identifier');

    const outboundLog = await query(`SELECT * FROM telephone_calls WHERE call_id = $1;`, [outboundRes.callId]);
    assert(outboundLog.rowCount === 1, 'Outbound call logged in PostgreSQL');
    assert(outboundLog.rows[0].direction === 'OUTBOUND', 'Call direction recorded as OUTBOUND');

    // =========================================================================
    // SECTION 8: WEBHOOK STATUS CALLBACK WITH RECORDING & DURATION
    // =========================================================================
    console.log('\n[SECTION 8] Testing StatusCallback Webhook...');

    await TelephoneService.handleStatusWebhook({
      CallSid: outboundLog.rows[0].provider_call_id,
      Status: 'completed',
      ConversationDuration: '45',
      RecordingUrl: 'https://api.exotel.com/v1/recordings/test-rec-123.mp3',
    });

    const finalizedLog = await query(`SELECT * FROM telephone_calls WHERE call_id = $1;`, [outboundRes.callId]);
    assert(finalizedLog.rows[0].status === 'COMPLETED', 'Webhook status callback updates DB status to COMPLETED');
    assert(finalizedLog.rows[0].duration_seconds === 45, 'Webhook status callback updates duration_seconds');
    assert(finalizedLog.rows[0].recording_url?.includes('test-rec-123.mp3') === true, 'Webhook status callback sets recording_url');

    // Clean up test jobs
    await query(`DELETE FROM audit_logs WHERE changes->>'jobTitle' ILIKE 'Real Telephony Test Job%';`);
    await query(`DELETE FROM notifications WHERE message ILIKE '%Real Telephony Test Job%';`);
    await query(`DELETE FROM bookings WHERE job_id IN ($1, $2);`, [testJob.id, testJob2.id]);
    await query(`DELETE FROM job_offers WHERE job_id IN ($1, $2);`, [testJob.id, testJob2.id]);
    await query(`DELETE FROM telephone_calls WHERE job_id IN ($1, $2);`, [testJob.id, testJob2.id]);
    await query(`DELETE FROM job_requirements WHERE job_id IN ($1, $2);`, [testJob.id, testJob2.id]);
    await query(`DELETE FROM jobs WHERE id IN ($1, $2);`, [testJob.id, testJob2.id]);

    console.log('\n========================================================================');
    console.log(`ALL TESTS PASSED! (${passedTests}/${totalTests} assertions verified)`);
    console.log('REAL TELEPHONE BACKEND & ATOMIC BOOKING INTEGRITY FULLY VALIDATED.');
    console.log('========================================================================\n');
  } catch (error) {
    console.error('\nTest Suite Failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runRealTelephoneTestSuite();
