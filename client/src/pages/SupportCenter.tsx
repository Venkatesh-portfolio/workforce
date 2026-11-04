import { LifeBuoy, LogOut, MessageSquare, Shield, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSeo } from '../hooks/useSeo';

const CATEGORIES = ['ACCOUNT', 'JOBS', 'BOOKINGS', 'PAYMENTS', 'VERIFICATION', 'TELEPHONE', 'COMPLAINT', 'TECHNICAL', 'OTHER'];
const card = 'rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5';
const input = 'w-full rounded-xl border border-slate-300 dark:border-navy-600 dark:bg-navy-900 dark:text-white px-3 py-2.5 text-sm min-h-[44px]';

/** Support tickets (users see their own; ADMIN/SUPER_ADMIN see all and can reply / change status). */
export const SupportCenter: React.FC = () => {
  useSeo({ title: 'Support', noindex: true });
  const { user } = useAuth();
  const staff = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const [tickets, setTickets] = useState<any[] | null>(null);
  const [open, setOpen] = useState<any>(null);
  const [form, setForm] = useState({ category: 'JOBS', subject: '', description: '' });
  const [reply, setReply] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => api.getTickets().then(setTickets).catch(() => setTickets([]));
  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createTicket(form);
      setForm({ category: 'JOBS', subject: '', description: '' });
      setMsg('Ticket created. You will be notified when support replies.');
      load();
    } catch (err: any) {
      setMsg(err.message);
    }
  };
  const openTicket = async (id: string) => setOpen(await api.getTicket(id));
  const send = async () => {
    if (!reply.trim()) return;
    await api.replyTicket(open.id, reply);
    setReply('');
    openTicket(open.id);
    load();
  };

  return (
    <div className="max-w-5xl mx-auto w-full px-4 py-6 grid gap-4" data-testid="support-center">
      <h1 className="text-2xl font-black text-navy-900 dark:text-white flex items-center gap-2"><LifeBuoy /> {staff ? 'Support desk' : 'Help & Support'}</h1>
      {!staff && (
        <form onSubmit={create} className={`${card} grid gap-3`}>
          <h2 className="font-bold dark:text-white">Raise a ticket or complaint</h2>
          <select aria-label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={input}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase()}</option>)}
          </select>
          <input data-testid="ticket-subject" required minLength={3} placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={input} />
          <textarea data-testid="ticket-description" required minLength={10} rows={4} placeholder="Describe the issue (at least 10 characters)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={input} />
          <button data-testid="ticket-submit" className="justify-self-start px-5 py-2.5 rounded-xl bg-brand-blue text-white font-bold min-h-[44px]">Submit ticket</button>
          {msg && <p className="text-xs text-slate-600 dark:text-slate-300">{msg}</p>}
        </form>
      )}
      <div className={card}>
        <h2 className="font-bold mb-3 dark:text-white">{staff ? 'All tickets' : 'My tickets'}</h2>
        {tickets === null ? <div className="h-16 bg-slate-100 dark:bg-navy-700 rounded animate-pulse" /> : tickets.length === 0 ? <p className="text-sm text-slate-500">No tickets yet.</p> : (
          <ul className="divide-y divide-slate-100 dark:divide-navy-700">
            {tickets.map((t) => (
              <li key={t.id}>
                <button onClick={() => openTicket(t.id)} className="w-full text-left py-3 flex items-center justify-between gap-3">
                  <span>
                    <span className="block font-semibold text-sm dark:text-white">{t.subject}</span>
                    <span className="text-xs text-slate-500">{t.category} · {new Date(t.created_at).toLocaleString()} {staff && `· ${t.user_role}`}</span>
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${t.status === 'RESOLVED' || t.status === 'CLOSED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{t.status}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {open && (
        <div className={card} data-testid="ticket-detail">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold dark:text-white">{open.subject}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{open.description}</p>
            </div>
            {staff && (
              <select aria-label="Ticket status" value={open.status} onChange={async (e) => { await api.setTicketStatus(open.id, e.target.value); openTicket(open.id); load(); }} className="rounded-lg border border-slate-300 px-2 py-1 text-xs">
                {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => <option key={s}>{s}</option>)}
              </select>
            )}
          </div>
          <div className="mt-4 grid gap-2">
            {open.messages.map((m: any) => (
              <div key={m.id} className={`p-3 rounded-xl text-sm ${m.is_staff ? 'bg-sky-50 dark:bg-navy-700 text-navy-900 dark:text-white' : 'bg-slate-50 dark:bg-navy-900 dark:text-slate-200'}`}>
                <b className="text-xs">{m.is_staff ? 'WORKFORCE Support' : 'You'}</b>
                <p>{m.message}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input aria-label="Reply" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply" className={input} />
            <button onClick={send} className="px-4 rounded-xl bg-navy-800 text-white flex items-center gap-1 text-sm font-bold"><MessageSquare size={14} /> Send</button>
          </div>
        </div>
      )}
    </div>
  );
};

/** Account settings: notification consent, quiet hours, active sessions, account deletion request. */
export const AccountSettings: React.FC = () => {
  useSeo({ title: 'Account settings', noindex: true });
  const { logout } = useAuth();
  const [prefs, setPrefs] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [deletion, setDeletion] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    api.getNotificationPrefs().then(setPrefs).catch(() => {});
    api.getSessions().then(setSessions).catch(() => {});
    api.getAccountDeletion().then(setDeletion).catch(() => {});
  };
  useEffect(load, []);

  const save = async (patch: any) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      await api.updateNotificationPrefs({
        in_app: next.in_app, email: next.email, sms: next.sms, push: next.push, voice_calls: next.voice_calls,
        sound_alerts: next.sound_alerts, marketing_consent: next.marketing_consent,
        quiet_hours_start: next.quiet_hours_start || null, quiet_hours_end: next.quiet_hours_end || null,
      });
      setMsg('Preferences saved.');
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const toggles: [string, string][] = [
    ['in_app', 'In-app notifications'], ['sound_alerts', 'Alert sound for new offers (while app is open)'], ['push', 'Browser / push notifications'],
    ['email', 'Email notifications'], ['sms', 'SMS notifications'], ['voice_calls', 'Phone-call job alerts (workers)'], ['marketing_consent', 'Product news & offers'],
  ];

  return (
    <div className="max-w-3xl mx-auto w-full px-4 py-6 grid gap-4" data-testid="account-settings">
      <h1 className="text-2xl font-black text-navy-900 dark:text-white flex items-center gap-2"><Shield /> Account settings</h1>
      {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      {prefs && (
        <section className={card}>
          <h2 className="font-bold mb-2 dark:text-white">Notifications & consent</h2>
          {toggles.map(([k, label]) => (
            <label key={k} className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-navy-700 text-sm dark:text-slate-200">
              {label}
              <input data-testid={`pref-${k}`} type="checkbox" className="w-5 h-5" checked={!!prefs[k]} onChange={(e) => save({ [k]: e.target.checked })} />
            </label>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs font-bold uppercase text-slate-500">
            <label>Quiet hours start<input type="time" value={prefs.quiet_hours_start?.slice(0, 5) || ''} onChange={(e) => save({ quiet_hours_start: e.target.value })} className={input} /></label>
            <label>Quiet hours end<input type="time" value={prefs.quiet_hours_end?.slice(0, 5) || ''} onChange={(e) => save({ quiet_hours_end: e.target.value })} className={input} /></label>
          </div>
        </section>
      )}
      <section className={card}>
        <h2 className="font-bold mb-2 dark:text-white">Active sessions</h2>
        {sessions.map((s) => (
          <div key={s.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-navy-700 text-sm dark:text-slate-200">
            <span className="truncate max-w-[70%]">{s.user_agent || 'Unknown device'} <span className="text-xs text-slate-500">· since {new Date(s.created_at).toLocaleDateString()}</span></span>
            <button onClick={async () => { await api.revokeSession(s.id); load(); }} className="text-xs text-red-600 font-bold">Sign out</button>
          </div>
        ))}
        <button onClick={async () => { await api.logoutAll(); logout(); }} className="mt-3 flex items-center gap-2 text-sm font-bold text-red-600"><LogOut size={14} /> Sign out of all devices</button>
      </section>
      <section className={card}>
        <h2 className="font-bold mb-2 dark:text-white flex items-center gap-2"><Trash2 size={16} /> Delete my account</h2>
        {deletion?.status === 'PENDING' ? (
          <p className="text-sm text-amber-700">Deletion request submitted on {new Date(deletion.created_at).toLocaleDateString()}. Our team will process it.</p>
        ) : !confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="px-4 py-2 rounded-xl border-2 border-red-300 text-red-700 text-sm font-bold">Request account deletion</button>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm text-slate-600 dark:text-slate-300">Are you sure? Active bookings must be completed or cancelled first. Records required by law may be retained.</p>
            <textarea rows={2} placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className={input} />
            <div className="flex gap-2">
              <button onClick={async () => { await api.requestAccountDeletion(reason); setConfirmDelete(false); load(); }} className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-bold">Confirm request</button>
              <button onClick={() => setConfirmDelete(false)} className="px-4 py-2 rounded-xl border text-sm dark:text-white">Cancel</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
