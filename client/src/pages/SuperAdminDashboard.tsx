import { Activity, BarChart3, Database, PhoneCall, RefreshCw, Settings, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useSeo } from '../hooks/useSeo';

const Stat: React.FC<{ label: string; value: any; tone?: string; testId?: string }> = ({ label, value, tone, testId }) => (
  <div className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-4">
    <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">{label}</p>
    <p data-testid={testId} className={`text-2xl font-black mt-1 ${tone || 'text-navy-900 dark:text-white'}`}>{value ?? '—'}</p>
  </div>
);

const Health: React.FC<{ label: string; ok: boolean; detail?: string }> = ({ label, ok, detail }) => (
  <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-navy-700 last:border-0">
    <span className="text-sm text-slate-700 dark:text-slate-200">{label}</span>
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${ok ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{detail || (ok ? 'OK' : 'Attention')}</span>
  </div>
);

const WeightsEditor: React.FC<{ value: any; onSaved: () => void }> = ({ value, onSaved }) => {
  const [w, setW] = useState(value);
  const [msg, setMsg] = useState<string | null>(null);
  const sum = Object.values(w).reduce((s: number, v: any) => s + Number(v), 0) as number;
  const save = async () => {
    try {
      await api.updateSuperSetting('matching_weights', Object.fromEntries(Object.entries(w).map(([k, v]) => [k, Number(v)])));
      setMsg('Saved. New matches use these weights.');
      onSaved();
    } catch (e: any) {
      setMsg(e.message);
    }
  };
  return (
    <div>
      <div className="grid sm:grid-cols-5 gap-3">
        {Object.keys(w).map((k) => (
          <label key={k} className="text-xs font-bold uppercase text-slate-500">
            {k}
            <input data-testid={`weight-${k}`} type="number" step="0.05" min="0" max="1" value={w[k]} onChange={(e) => setW({ ...w, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-navy-600 dark:bg-navy-900 dark:text-white px-2 py-2 text-sm" />
          </label>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className={`text-xs font-bold ${Math.abs(sum - 1) < 0.001 ? 'text-emerald-600' : 'text-amber-600'}`}>Total: {sum.toFixed(2)} (must be 1.00)</span>
        <button data-testid="save-weights" onClick={save} className="px-4 py-2 rounded-lg bg-brand-blue text-white text-sm font-bold">Save weights</button>
        {msg && <span className="text-xs text-slate-600 dark:text-slate-300">{msg}</span>}
      </div>
    </div>
  );
};

const DispatchEditor: React.FC<{ value: any; onSaved: () => void }> = ({ value, onSaved }) => {
  const [d, setD] = useState(value);
  const [msg, setMsg] = useState<string | null>(null);
  const fields: [string, string][] = [['offer_expiry_seconds', 'Offer expiry (s)'], ['batch_multiplier', 'Offers per open slot'], ['max_rounds', 'Max dispatch rounds'], ['min_match_score', 'Min match score']];
  const save = async () => {
    try {
      await api.updateSuperSetting('dispatch', { ...d, ...Object.fromEntries(fields.map(([k]) => [k, Number(d[k])])) });
      setMsg('Saved.');
      onSaved();
    } catch (e: any) {
      setMsg(e.message);
    }
  };
  return (
    <div>
      <div className="grid sm:grid-cols-4 gap-3">
        {fields.map(([k, label]) => (
          <label key={k} className="text-xs font-bold uppercase text-slate-500">{label}
            <input type="number" value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-navy-600 dark:bg-navy-900 dark:text-white px-2 py-2 text-sm" />
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-700 dark:text-slate-200">
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!d.auto_dispatch} onChange={(e) => setD({ ...d, auto_dispatch: e.target.checked })} /> Auto-dispatch on publish</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!d.voice_dispatch} onChange={(e) => setD({ ...d, voice_dispatch: e.target.checked })} /> Outbound voice calls (uses configured telephony provider)</label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button onClick={save} className="px-4 py-2 rounded-lg bg-brand-blue text-white text-sm font-bold">Save dispatch rules</button>
        {msg && <span className="text-xs text-slate-600 dark:text-slate-300">{msg}</span>}
      </div>
    </div>
  );
};

export const SuperAdminDashboard: React.FC = () => {
  useSeo({ title: 'Founder Control Centre', noindex: true });
  const [tab, setTab] = useState<'overview' | 'operations' | 'analytics' | 'config'>('overview');
  const [overview, setOverview] = useState<any>(null);
  const [ops, setOps] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [period, setPeriod] = useState('day');
  const [settings, setSettings] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    api.getSuperOverview().then(setOverview).catch((e) => setError(e.message));
    api.getSuperOperations().then(setOps).catch(() => {});
    api.getSuperSettings().then(setSettings).catch(() => {});
  };
  useEffect(load, []);
  useEffect(() => {
    api.getSuperAnalytics(period).then(setAnalytics).catch(() => {});
  }, [period]);

  const tabs = [
    { k: 'overview', l: 'Business', i: <Users size={16} /> },
    { k: 'operations', l: 'Operations', i: <Activity size={16} /> },
    { k: 'analytics', l: 'Analytics', i: <BarChart3 size={16} /> },
    { k: 'config', l: 'Configuration', i: <Settings size={16} /> },
  ] as const;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 py-6" data-testid="superadmin-dashboard">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-xs uppercase font-bold tracking-widest text-brand-blue">Super Admin</p>
          <h1 className="text-2xl sm:text-3xl font-black text-navy-900 dark:text-white">Founder Control Centre</h1>
          <p className="text-xs text-slate-500">All figures are calculated live from stored records.</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-navy-600 text-sm dark:text-white"><RefreshCw size={14} /> Refresh</button>
      </div>
      {error && <p className="mt-4 text-red-600 text-sm">{error}</p>}
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button key={t.k} data-testid={`super-tab-${t.k}`} onClick={() => setTab(t.k)} className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold min-h-[40px] ${tab === t.k ? 'bg-navy-800 text-white' : 'bg-white dark:bg-navy-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-navy-700'}`}>
            {t.i}{t.l}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        !overview ? <div className="mt-6 h-40 rounded-2xl bg-slate-200 dark:bg-navy-800 animate-pulse" /> : (
          <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat testId="stat-total-users" label="Total users" value={overview.users.total} />
            <Stat label="Workers" value={overview.users.workers} />
            <Stat label="Employers" value={overview.users.employers} />
            <Stat label="Active jobs" value={overview.jobs.active} tone="text-brand-blue" />
            <Stat label="Successful matches (accepted offers)" value={overview.successful_matches} tone="text-emerald-600" />
            <Stat label="Confirmed bookings" value={overview.bookings.confirmed} />
            <Stat label="Completed bookings" value={overview.bookings.completed} />
            <Stat label="Cancelled bookings" value={overview.bookings.cancelled} tone="text-amber-600" />
            <Stat label="Repeat employers" value={overview.repeat_employers} />
            <Stat label="Offer → booking conversion" value={`${overview.booking_conversion_pct}%`} />
            <Stat label="Pro memberships active" value={overview.memberships?.pro_active} />
            <Stat label="Payment records (₹)" value={Number(overview.revenue.recorded_payments).toLocaleString('en-IN')} />
            <div className="col-span-2 md:col-span-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">{overview.revenue.note} ({overview.revenue.demo_records} demo records of {overview.revenue.total_records}.)</div>
          </div>
        )
      )}

      {tab === 'operations' && ops && (
        <div className="mt-6 grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5">
            <h2 className="font-bold flex items-center gap-2 dark:text-white"><Database size={16} /> Platform health</h2>
            <Health label="API" ok detail={`up · ${Math.round(ops.api.uptime_seconds / 60)} min · ${ops.api.memory_mb} MB`} />
            <Health label="Database" ok={ops.database.status === 'up'} detail={ops.database.status === 'up' ? `${ops.database.latency_ms} ms` : 'DOWN'} />
            <Health label="Dispatch sweeper" ok={!ops.dispatch.lastSweepError} detail={ops.dispatch.lastSweepError || `${ops.dispatch.pending_offers} pending offers`} />
            <Health label="Realtime (Socket.IO)" ok={ops.realtime.enabled} detail={`${ops.realtime.connections} connected`} />
            <Health label="AI provider" ok={ops.ai.provider !== 'RULE_BASED_FALLBACK'} detail={ops.ai.provider} />
            <Health label="Payments" ok={ops.payments.live} detail={ops.payments.live ? 'Razorpay live' : `${ops.payments.gateway} (no real money)`} />
          </div>
          <div className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5">
            <h2 className="font-bold flex items-center gap-2 dark:text-white"><PhoneCall size={16} /> Notifications & telephony</h2>
            <Health label="In-app notifications (24h)" ok detail={String(ops.notifications.in_app_last_24h)} />
            <Health label="SMS provider" ok={ops.notifications.sms_available && ops.notifications.sms_provider !== 'mock_testing'} detail={ops.notifications.sms_provider} />
            <Health label="Email" ok={ops.notifications.email !== 'NOT_CONFIGURED'} detail={ops.notifications.email} />
            <Health label="Web Push / FCM" ok={ops.notifications.web_push !== 'NOT_CONFIGURED'} detail={`${ops.notifications.web_push} / ${ops.notifications.fcm}`} />
            <Health label="Telephony provider" ok={ops.telephony.mode === 'REAL'} detail={`${ops.telephony.provider} (${ops.telephony.mode})`} />
            <Health label="Voice call queue" ok={!ops.voice_queue.failed} detail={`${ops.voice_queue.queued} queued · ${ops.voice_queue.failed} failed`} />
            <Health label="Failed calls (all time)" ok={!ops.telephony.failed_calls} detail={`${ops.telephony.failed_calls} of ${ops.telephony.total_calls}`} />
          </div>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="mt-6 grid gap-4">
          <div className="flex gap-2">{['day', 'week', 'month'].map((p) => <button key={p} onClick={() => setPeriod(p)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${period === p ? 'bg-brand-blue text-white' : 'bg-white dark:bg-navy-800 dark:text-white border border-slate-200 dark:border-navy-700'}`}>{p === 'day' ? 'Daily' : p === 'week' ? 'Weekly' : 'Monthly'}</button>)}</div>
          {analytics && (
            <>
              <div className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5 overflow-x-auto">
                <h2 className="font-bold mb-3 dark:text-white">Trend</h2>
                <div className="flex items-end gap-2 h-40 min-w-[480px]">
                  {analytics.trend.map((t: any) => {
                    const max = Math.max(1, ...analytics.trend.map((x: any) => Math.max(x.jobs_posted, x.bookings, x.new_users)));
                    return (
                      <div key={t.bucket} className="flex-1 flex flex-col items-center gap-1" title={`${t.bucket}: ${t.new_users} users, ${t.jobs_posted} jobs, ${t.bookings} bookings`}>
                        <div className="w-full flex items-end gap-0.5 h-32">
                          <div className="flex-1 bg-sky-300 rounded-t" style={{ height: `${(t.new_users / max) * 100}%` }} />
                          <div className="flex-1 bg-brand-blue rounded-t" style={{ height: `${(t.jobs_posted / max) * 100}%` }} />
                          <div className="flex-1 bg-emerald-500 rounded-t" style={{ height: `${(t.bookings / max) * 100}%` }} />
                        </div>
                        <span className="text-[9px] text-slate-500">{t.bucket.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 mt-2">Light blue: new users · Blue: jobs posted · Green: bookings</p>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5">
                  <h2 className="font-bold mb-2 dark:text-white">Location performance</h2>
                  <table className="w-full text-sm dark:text-slate-200"><thead><tr className="text-left text-xs text-slate-500"><th>Location</th><th>Jobs</th><th>Filled</th></tr></thead>
                    <tbody>{analytics.by_location.map((l: any) => <tr key={l.location} className="border-t border-slate-100 dark:border-navy-700"><td className="py-1.5">{l.location}</td><td>{l.jobs}</td><td>{l.filled_positions}/{l.positions}</td></tr>)}</tbody></table>
                </div>
                <div className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5">
                  <h2 className="font-bold mb-2 dark:text-white">Skill demand vs supply</h2>
                  <table className="w-full text-sm dark:text-slate-200"><thead><tr className="text-left text-xs text-slate-500"><th>Skill</th><th>Jobs</th><th>Workers</th></tr></thead>
                    <tbody>{analytics.by_skill.map((s: any) => <tr key={s.skill} className="border-t border-slate-100 dark:border-navy-700"><td className="py-1.5">{s.skill}</td><td>{s.demand_jobs}</td><td>{s.supply_workers}</td></tr>)}</tbody></table>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Worker activation (≥1 booking)" value={`${analytics.worker_activation.activated} / ${analytics.worker_activation.workers}`} />
                <Stat label="Employers active last 30 days" value={`${analytics.employer_retention.active_last_30d} / ${analytics.employer_retention.employers_with_jobs}`} />
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'config' && settings && (
        <div className="mt-6 grid gap-4">
          <section className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5">
            <h2 className="font-bold mb-3 dark:text-white">Matching weights</h2>
            <WeightsEditor value={settings.matching_weights} onSaved={load} />
          </section>
          <section className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5">
            <h2 className="font-bold mb-3 dark:text-white">Dispatch & offer expiry</h2>
            <DispatchEditor value={settings.dispatch} onSaved={load} />
          </section>
          <section className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5 text-sm dark:text-slate-200">
            <h2 className="font-bold mb-2 dark:text-white">Other configuration</h2>
            <p><b>Languages:</b> {settings.languages.join(', ')}</p>
            <p><b>IVR:</b> default {settings.ivr.default_language}, max {settings.ivr.max_call_attempts} attempts, retry after {settings.ivr.retry_delay_minutes} min</p>
            <p><b>Policies:</b> worker late-cancellation window {settings.policies.worker_cancellation_window_hours} h</p>
            <p className="mt-2"><b>Job categories:</b> {settings.job_categories.join(' · ')}</p>
            <p className="mt-2 text-xs text-slate-500">These values are editable through PUT /api/superadmin/settings/:key and every change is audit-logged.</p>
          </section>
        </div>
      )}
    </div>
  );
};
