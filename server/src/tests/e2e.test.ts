/**
 * WORKFORCE end-to-end API test suite.
 * Runs against a live server + the same PostgreSQL database (dev/staging only — never production).
 *   API_BASE=http://localhost:8001/api npx tsx src/tests/e2e.test.ts
 */
import { pool, query } from '../config/db';
import { DispatchService } from '../services/DispatchService';

const BASE = process.env.API_BASE || 'http://localhost:8001/api';
if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run E2E tests against production.');

let passed = 0;
let failed = 0;
const failures: string[] = [];
const uniq = Date.now().toString().slice(-7);

async function api(path: string, opts: { method?: string; body?: any; token?: string; cookie?: string } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.cookie ? { Cookie: opts.cookie } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  return { status: res.status, data, headers: res.headers };
}

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e: any) {
    failed++;
    failures.push(`${name}: ${e.message}`);
    console.log(`  ✗ ${name} — ${e.message}`);
  }
}
function expect(cond: any, msg: string) {
  if (!cond) throw new Error(msg);
}

async function registerWorker(n: number, ctx: any) {
  const r = await api('/auth/register', {
    body: {
      role: 'WORKER', email: `e2e.worker${n}.${uniq}@test.local`, phone: `9${uniq}${n}${n}`.slice(0, 10),
      password: 'E2eWorkerPass!1', name: `E2E Worker ${n}`, location_id: ctx.locationId, preferred_wage: 600, experience_years: 3,
    },
  });
  expect(r.status === 201 && r.data.token, `register worker ${n} failed: ${r.status} ${JSON.stringify(r.data)}`);
  const upd = await api('/workers/me', { method: 'PUT', token: r.data.token, body: { skill_ids: [ctx.skillId], location_id: ctx.locationId, preferred_wage: 600 } });
  expect(upd.status === 200, `worker profile update failed ${upd.status} ${JSON.stringify(upd.data)}`);
  return { token: r.data.token, id: r.data.user.id, refresh: r.data.refreshToken, phone: r.data.user.phone };
}

async function main() {
  console.log(`\nWORKFORCE E2E — ${BASE}\n`);
  const ctx: any = {};
  const skills = await api('/meta/skills');
  const locations = await api('/meta/locations');
  ctx.skillId = skills.data.find((s: any) => /electric/i.test(s.name))?.id || skills.data[0].id;
  ctx.locationId = locations.data.find((l: any) => /karimnagar/i.test(l.name))?.id || locations.data[0].id;

  // Isolate: make the seeded workers unavailable for this skill test? No — we use a unique job date & check our workers only.
  await test('1. Worker registration', async () => { ctx.w1 = await registerWorker(1, ctx); });
  await test('1b. Second & third worker registration', async () => { ctx.w2 = await registerWorker(2, ctx); ctx.w3 = await registerWorker(3, ctx); });
  await test('2. Employer registration', async () => {
    const r = await api('/auth/register', { body: { role: 'EMPLOYER', email: `e2e.emp.${uniq}@test.local`, phone: `8${uniq}55`.slice(0, 10), password: 'E2eEmployerPass!1', business_name: 'E2E Builders', contact_name: 'E2E Contact', location_id: ctx.locationId } });
    expect(r.status === 201, `status ${r.status} ${JSON.stringify(r.data)}`);
    ctx.emp = { token: r.data.token, id: r.data.user.id };
  });
  await test('2b. Public signup cannot create ADMIN / SUPER_ADMIN', async () => {
    const r = await api('/auth/register', { body: { role: 'SUPER_ADMIN', email: `x${uniq}@t.local`, phone: '9000000001', password: 'whatever123' } });
    expect(r.status === 400, `expected 400 got ${r.status}`);
  });
  await test('3/4. Worker & employer login (password)', async () => {
    const a = await api('/auth/login', { body: { identifier: `e2e.worker1.${uniq}@test.local`, password: 'E2eWorkerPass!1' } });
    const b = await api('/auth/login', { body: { identifier: `e2e.emp.${uniq}@test.local`, password: 'E2eEmployerPass!1' } });
    expect(a.status === 200 && a.data.user.role === 'WORKER', 'worker login');
    expect(b.status === 200 && b.data.user.role === 'EMPLOYER', 'employer login');
    expect(String(a.headers.get('set-cookie') || '').includes('HttpOnly'), 'refresh cookie must be HttpOnly');
  });
  await test('3b. Wrong password rejected', async () => {
    const r = await api('/auth/login', { body: { identifier: `e2e.worker1.${uniq}@test.local`, password: 'nope-wrong' } });
    expect(r.status === 401, `got ${r.status}`);
  });
  await test('5/30. Role permissions & unauthorized access', async () => {
    expect((await api('/jobs', { body: { title: 'x' }, token: ctx.w1.token })).status === 403, 'worker must not post jobs');
    expect((await api('/admin/metrics', { token: ctx.emp.token })).status === 403, 'employer must not access admin');
    expect((await api('/superadmin/overview')).status === 401, 'no token → 401');
    expect((await api('/bookings/worker', { token: 'garbage.token.value' })).status === 401, 'bad token → 401');
    expect((await api('/telephone/call-worker', { body: {} })).status === 401, 'outbound call needs auth');
  });
  await test('Refresh-token rotation + reuse detection', async () => {
    const r1 = await api('/auth/refresh', { body: { refreshToken: ctx.w3.refresh } });
    expect(r1.status === 200 && r1.data.refreshToken && r1.data.token, `rotate failed ${r1.status}`);
    const replay = await api('/auth/refresh', { body: { refreshToken: ctx.w3.refresh } });
    expect(replay.status === 401, 'replayed token must be rejected');
    const r2 = await api('/auth/refresh', { body: { refreshToken: r1.data.refreshToken } });
    expect(r2.status === 401, 'family must be revoked after reuse');
  });
  await test('Mobile OTP login (dev mock provider)', async () => {
    const req = await api('/auth/otp/request', { body: { phone: ctx.w2.phone } });
    expect(req.status === 200 && req.data.challengeId, `otp request ${req.status} ${JSON.stringify(req.data)}`);
    expect(req.data.devCode, 'dev code expected in development');
    const bad = await api('/auth/otp/verify', { body: { challengeId: req.data.challengeId, code: '000000' === req.data.devCode ? '111111' : '000000' } });
    expect(bad.status === 401, 'wrong code must fail');
    const ok = await api('/auth/otp/verify', { body: { challengeId: req.data.challengeId, code: req.data.devCode } });
    expect(ok.status === 200 && ok.data.user.id === ctx.w2.id, `verify ${ok.status}`);
    const again = await api('/auth/otp/verify', { body: { challengeId: req.data.challengeId, code: req.data.devCode } });
    expect(again.status === 401, 'OTP must be single-use');
    const unknown = await api('/auth/otp/request', { body: { phone: '9999911111' } });
    expect(unknown.status === 200 && !unknown.data.devCode, 'unknown phone must not reveal existence');
  });
  await test('6. Worker profile has skills', async () => {
    const r = await api('/auth/me', { token: ctx.w1.token });
    expect(r.data.profile.skills.some((s: any) => s.id === ctx.skillId), 'skill missing');
  });
  await test('7. Employer profile update', async () => {
    const r = await api('/employers/me', { method: 'PUT', token: ctx.emp.token, body: { description: 'E2E test employer' } });
    expect(r.status === 200, `status ${r.status}`);
  });

  // Only our three E2E workers should match this job: pick a future date and make seeded workers' skill irrelevant by min score.
  const date = new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10);
  await test('AI job description (provider or labelled fallback)', async () => {
    const r = await api('/jobs/generate-description', { token: ctx.emp.token, body: { title: 'Electrician', skills: ['Electrical'], wage: 800, location: 'Karimnagar' } });
    expect(r.status === 200 && r.data.description && ['AI', 'TEMPLATE_FALLBACK'].includes(r.data.source), 'generator failed');
  });
  await test('8/11. Job posting triggers dispatch (matching → offers)', async () => {
    const r = await api('/jobs', { token: ctx.emp.token, body: { title: `E2E Electrician ${uniq}`, category: 'Electrical', location_id: ctx.locationId, workers_needed: 1, date, start_time: '09:00', end_time: '17:00', wage: 800, required_skill_ids: [ctx.skillId] } });
    expect(r.status === 201, `status ${r.status} ${JSON.stringify(r.data)}`);
    ctx.job = r.data;
    expect(r.data.dispatch && r.data.dispatch.dispatched >= 1, `no offers dispatched: ${JSON.stringify(r.data.dispatch)}`);
  });
  await test('9. Job search (public, filters)', async () => {
    const r = await api(`/jobs?location_id=${ctx.locationId}&min_wage=700`);
    expect(r.status === 200 && r.data.some((j: any) => j.id === ctx.job.id), 'job not found in search');
  });
  await test('10. AI matching uses DB records with explanations', async () => {
    const r = await api(`/matches/job/${ctx.job.id}`, { token: ctx.emp.token });
    const m = r.data.find((x: any) => x.worker_id === ctx.w1.id);
    expect(m && m.total_score > 0 && m.match_reasons?.skills, 'match for worker 1 missing');
  });

  // Force our three workers to hold pending offers for a 1-position job (concurrency test)
  await test('28. Duplicate offer protection', async () => {
    await query(`DELETE FROM job_offers WHERE job_id = $1 AND worker_id = ANY($2) AND status = 'PENDING' AND false`, [ctx.job.id, []]); // no-op guard
    for (const w of [ctx.w1, ctx.w2, ctx.w3]) {
      const has = await query(`SELECT 1 FROM job_offers WHERE job_id = $1 AND worker_id = $2 AND status = 'PENDING'`, [ctx.job.id, w.id]);
      if (!has.rowCount) {
        const s = await api('/offers/send', { token: ctx.emp.token, body: { job_id: ctx.job.id, worker_id: w.id, wage: 800 } });
        expect(s.status === 201, `manual offer failed ${JSON.stringify(s.data)}`);
      }
    }
    const dup = await api('/offers/send', { token: ctx.emp.token, body: { job_id: ctx.job.id, worker_id: ctx.w1.id, wage: 800 } });
    expect(dup.status === 400, 'duplicate pending offer must be rejected');
  });
  await test('Live offers endpoint shows countdown data', async () => {
    const r = await api('/dispatch/my-live-offers', { token: ctx.w1.token });
    expect(r.data.some((o: any) => o.job_id === ctx.job.id && o.expiry), 'live offer missing');
  });
  await test('13. Offer rejection', async () => {
    const offers = await api('/offers/worker', { token: ctx.w3.token });
    const o = offers.data.find((x: any) => x.job_id === ctx.job.id && x.status === 'PENDING');
    const r = await api(`/offers/${o.id}/reject`, { token: ctx.w3.token, body: {} });
    expect(r.status === 200, `reject ${r.status}`);
  });
  await test('27/E. Concurrent acceptance prevents overbooking', async () => {
    const o1 = (await api('/offers/worker', { token: ctx.w1.token })).data.find((x: any) => x.job_id === ctx.job.id && x.status === 'PENDING');
    const o2 = (await api('/offers/worker', { token: ctx.w2.token })).data.find((x: any) => x.job_id === ctx.job.id && x.status === 'PENDING');
    const [a, b] = await Promise.all([
      api(`/offers/${o1.id}/accept`, { token: ctx.w1.token, body: {} }),
      api(`/offers/${o2.id}/accept`, { token: ctx.w2.token, body: {} }),
    ]);
    const ok = [a, b].filter((r) => r.status === 200);
    expect(ok.length === 1, `exactly one acceptance expected, got ${ok.length}`);
    const job = await api(`/jobs/${ctx.job.id}`);
    expect(job.data.workers_confirmed === 1 && job.data.status === 'FILLED', `job state ${job.data.workers_confirmed}/${job.data.status}`);
    ctx.winner = a.status === 200 ? ctx.w1 : ctx.w2;
    ctx.booking = (a.status === 200 ? a : b).data.booking;
  });
  await test('12/15. Offer acceptance created confirmed booking (both dashboards agree)', async () => {
    const wb = await api('/bookings/worker', { token: ctx.winner.token });
    const eb = await api('/bookings/employer', { token: ctx.emp.token });
    expect(wb.data.some((b: any) => b.id === ctx.booking.id && b.status === 'CONFIRMED'), 'worker booking missing');
    expect(eb.data.some((b: any) => b.id === ctx.booking.id), 'employer booking missing');
  });
  await test('14. Offer expiry (sweeper)', async () => {
    const j = await api('/jobs', { token: ctx.emp.token, body: { title: `E2E Expiry ${uniq}`, category: 'Electrical', location_id: ctx.locationId, workers_needed: 2, date, start_time: '18:00', end_time: '20:00', wage: 700, required_skill_ids: [ctx.skillId], auto_dispatch: false } });
    const s = await api('/offers/send', { token: ctx.emp.token, body: { job_id: j.data.id, worker_id: ctx.w3.id, wage: 700 } });
    await query(`UPDATE job_offers SET expiry = NOW() - INTERVAL '1 minute' WHERE id = $1`, [s.data.id]);
    await DispatchService.sweep();
    const st = await query('SELECT status FROM job_offers WHERE id = $1', [s.data.id]);
    expect(st.rows[0].status === 'EXPIRED', `status ${st.rows[0].status}`);
    const acc = await api(`/offers/${s.data.id}/accept`, { token: ctx.w3.token, body: {} });
    expect(acc.status === 400, 'expired offer must not be accepted');
    ctx.job2 = j.data;
  });
  await test('17. Worker attendance (check-in)', async () => {
    const r = await api(`/attendance/bookings/${ctx.booking.id}/check-in`, { token: ctx.winner.token, body: {} });
    expect(r.status === 200, `status ${r.status} ${JSON.stringify(r.data)}`);
    const dup = await api(`/attendance/bookings/${ctx.booking.id}/check-in`, { token: ctx.winner.token, body: {} });
    expect(dup.data.duplicate === true, 'duplicate check-in should be idempotent');
  });
  await test('18. Job completion → payment record (demo, labelled)', async () => {
    const r = await api(`/bookings/${ctx.booking.id}/complete`, { token: ctx.emp.token, body: {} });
    expect(r.status === 200, `complete ${r.status} ${JSON.stringify(r.data)}`);
    const p = await api('/payments', { token: ctx.emp.token });
    ctx.payment = p.data.find((x: any) => x.booking_id === ctx.booking.id);
    expect(ctx.payment && ctx.payment.status === 'PENDING' && ctx.payment.is_demo === true, 'demo payment record missing');
  });
  await test('29. Payment simulation (employer confirms, worker cannot)', async () => {
    const bad = await api(`/payments/${ctx.payment.id}/confirm`, { token: ctx.winner.token, body: {} });
    expect(bad.status >= 400, 'worker must not confirm payment');
    const ok = await api(`/payments/${ctx.payment.id}/confirm`, { token: ctx.emp.token, body: {} });
    expect(ok.status === 200 && ok.data.payment?.status === 'COMPLETED', `confirm ${ok.status}`);
  });
  await test('Membership cannot be activated without verification', async () => {
    const r = await api('/memberships/verify-payment', { token: ctx.emp.token, body: { orderId: 'ORDER-X', paymentReference: 'FAKE-123' } });
    expect(r.status === 400, `got ${r.status}`);
  });
  await test('19. Reviews (both directions, no duplicates)', async () => {
    const a = await api('/ratings', { token: ctx.emp.token, body: { ratee_id: ctx.winner.id, booking_id: ctx.booking.id, score: 5, feedback: 'Great work' } });
    const b = await api('/ratings', { token: ctx.winner.token, body: { ratee_id: ctx.emp.id, booking_id: ctx.booking.id, score: 4 } });
    expect(a.status < 300 && b.status < 300, `ratings ${a.status}/${b.status} ${JSON.stringify(a.data)}`);
    const dup = await api('/ratings', { token: ctx.emp.token, body: { ratee_id: ctx.winner.id, booking_id: ctx.booking.id, score: 1 } });
    expect(dup.status >= 400, 'duplicate rating must fail');
  });
  await test('16. Booking cancellation with policy', async () => {
    const j = ctx.job2;
    const s = await api('/offers/send', { token: ctx.emp.token, body: { job_id: j.id, worker_id: ctx.w3.id, wage: 700 } });
    const acc = await api(`/offers/${s.data.id}/accept`, { token: ctx.w3.token, body: {} });
    expect(acc.status === 200, `accept ${JSON.stringify(acc.data)}`);
    const c = await api(`/attendance/bookings/${acc.data.booking.id}/cancel`, { token: ctx.w3.token, body: { reason: 'sick' } });
    expect(c.status === 200, `cancel ${c.status} ${JSON.stringify(c.data)}`);
    const job = await api(`/jobs/${j.id}`);
    expect(job.data.workers_confirmed === 0, 'capacity must be released');
  });
  await test('20. Notifications delivered', async () => {
    const r = await api('/notifications', { token: ctx.emp.token });
    expect(r.data.some((n: any) => n.type === 'OFFER_ACCEPTED'), 'employer acceptance notification missing');
  });
  await test('Support ticket + admin reply', async () => {
    const t = await api('/support/tickets', { token: ctx.w1.token, body: { category: 'JOBS', subject: 'Question about offer', description: 'How long do offers stay open?' } });
    expect(t.status === 201, `ticket ${t.status} ${JSON.stringify(t.data)}`);
    const admin = await api('/auth/login', { body: { identifier: 'admin@workforce.local', password: 'AdminPass123!' } });
    ctx.admin = admin.data.token;
    const m = await api(`/support/tickets/${t.data.id}/messages`, { token: ctx.admin, body: { message: 'Offers expire after the countdown shown.' } });
    expect(m.status === 201 && m.data.is_staff, 'admin reply failed');
    const other = await api(`/support/tickets/${t.data.id}`, { token: ctx.w2.token });
    expect(other.status === 404, 'other users must not read tickets');
  });
  await test('Dispute / complaint submission', async () => {
    const r = await api('/disputes', { token: ctx.winner.token, body: { booking_id: ctx.booking.id, category: 'PAYMENT_ISSUE', description: 'E2E dispute test' } });
    expect(r.status < 300, `dispute ${r.status} ${JSON.stringify(r.data)}`);
  });
  await test('21. Admin verification', async () => {
    const r = await api(`/admin/verify/${ctx.w1.id}`, { method: 'PUT', token: ctx.admin, body: { status: 'VERIFIED' } });
    expect(r.status === 200, `verify ${r.status}`);
  });
  await test('22. Super Admin analytics & config', async () => {
    const f = await api('/auth/login', { body: { identifier: 'founder@workforce.local', password: 'FounderPass123!' } });
    expect(f.data.user?.role === 'SUPER_ADMIN', 'founder login');
    const o = await api('/superadmin/overview', { token: f.data.token });
    expect(o.status === 200 && o.data.users.total > 0, 'overview');
    const ops = await api('/superadmin/operations', { token: f.data.token });
    expect(ops.data.database.status === 'up', 'ops');
    const bad = await api('/superadmin/settings/matching_weights', { method: 'PUT', token: f.data.token, body: { value: { skills: 0.9, location: 0.9, availability: 0, wage: 0, experience: 0 } } });
    expect(bad.status === 400, 'weights must sum to 1');
    expect((await api('/superadmin/overview', { token: ctx.admin })).status === 403, 'ADMIN must not access super admin');
    expect((await api('/admin/metrics', { token: f.data.token })).status === 200, 'SUPER_ADMIN inherits admin');
  });
  await test('23/25/26. IVR inbound simulation: language → job search → keypad accept', async () => {
    const call = await api('/telephone/simulate/incoming', { body: { callerNumber: ctx.w3.phone, language: 'te' } });
    expect(call.status === 200 && call.data.callId, `incoming ${call.status} ${JSON.stringify(call.data).slice(0, 200)}`);
    const d = await api('/telephone/simulate/dtmf', { body: { callId: call.data.callId, key: '1', language: 'te' } });
    expect(d.status === 200, `dtmf ${d.status} ${JSON.stringify(d.data).slice(0, 200)}`);
    const log = await query('SELECT transcript FROM telephone_calls WHERE provider_call_id = $1 OR id::text = $1', [call.data.callId]);
    expect(log.rowCount === 1, 'call session not recorded');
  });
  await test('24. IVR outbound simulation (authorized employer)', async () => {
    const j = await api('/jobs', { token: ctx.emp.token, body: { title: `E2E Outbound ${uniq}`, category: 'Electrical', location_id: ctx.locationId, workers_needed: 1, date, start_time: '06:00', end_time: '08:00', wage: 650, required_skill_ids: [ctx.skillId], auto_dispatch: false } });
    const r = await api('/telephone/call-worker', { token: ctx.emp.token, body: { workerId: ctx.w3.id, jobId: j.data.id, language: 'hi' } });
    expect(r.status === 200, `outbound ${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);
  });
  await test('Voice agent retrieves real jobs', async () => {
    const r = await api('/ai/assistant/chat', { token: ctx.w3.token, body: { message: 'electrician job in Karimnagar', language: 'en' } });
    expect(r.status === 200 && (r.data.replyText || r.data.speechText), `assistant ${r.status}`);
  });
  await test('31. Database integrity constraints', async () => {
    let threw = false;
    try {
      await query(`INSERT INTO bookings (job_id, worker_id, employer_id, status) VALUES ($1, $2, $3, 'CONFIRMED'), ($1, $2, $3, 'CONFIRMED')`, [ctx.job2.id, ctx.w1.id, ctx.emp.id]);
    } catch {
      threw = true;
    }
    expect(threw, 'duplicate live booking must violate unique index');
    let threw2 = false;
    try {
      await query(`UPDATE jobs SET workers_confirmed = workers_needed + 1 WHERE id = $1`, [ctx.job.id]);
    } catch {
      threw2 = true;
    }
    expect(threw2, 'overbooking must violate CHECK constraint');
  });
  await test('32. Error handling (unknown route / bad id / validation)', async () => {
    expect((await api('/does-not-exist')).status === 404, '404');
    expect((await api('/jobs/not-a-uuid')).status === 404, 'bad id');
    const v = await api('/support/tickets', { token: ctx.w1.token, body: { category: 'NOPE' } });
    expect(v.status === 400 && v.data.error === 'Validation failed', 'validation');
  });
  await test('Logout revokes refresh token', async () => {
    const l = await api('/auth/login', { body: { identifier: `e2e.worker1.${uniq}@test.local`, password: 'E2eWorkerPass!1' } });
    await api('/auth/logout', { body: { refreshToken: l.data.refreshToken } });
    expect((await api('/auth/refresh', { body: { refreshToken: l.data.refreshToken } })).status === 401, 'revoked');
  });

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  if (failures.length) console.log(failures.map((f) => ` - ${f}`).join('\n'));
  await pool.end();
  process.exit(failed ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
