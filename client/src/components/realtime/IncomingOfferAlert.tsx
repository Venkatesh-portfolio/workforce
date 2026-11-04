import { BellRing, Briefcase, Check, Clock, IndianRupee, MapPin, Users, X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { getSocket } from '../../lib/socket';

interface LiveOffer {
  offer_id: string;
  job_id: string;
  job_title: string;
  employer_name?: string;
  location_name?: string;
  wage: number | string;
  payment_frequency?: string;
  date?: string;
  start_time?: string;
  end_time?: string;
  workers_needed?: number;
  skills?: string[];
  expiry: string;
}

/** Plays a short repeating chime while the app is open (Web Audio — no file needed). */
function useChime() {
  const ctxRef = useRef<AudioContext | null>(null);
  return useCallback(() => {
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctx = ctxRef.current || new Ctx();
      ctxRef.current = ctx;
      [0, 0.25, 0.5].forEach((t, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = i === 1 ? 988 : 784;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.22);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + t);
        o.stop(ctx.currentTime + t + 0.25);
      });
    } catch {
      /* audio blocked until user interacts — visual alert still shows */
    }
  }, []);
}

const secondsLeft = (expiry: string) => Math.max(0, Math.floor((new Date(expiry).getTime() - Date.now()) / 1000));

/**
 * Swiggy-style incoming offer alert for workers. Realtime via Socket.IO, falls back to polling.
 * Browsers cannot ring when the tab is closed; the future Android app (FCM) will handle that.
 */
export const IncomingOfferAlert: React.FC = () => {
  const [queue, setQueue] = useState<LiveOffer[]>([]);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const chime = useChime();
  const seen = useRef(new Set<string>());

  const announce = useCallback(
    (offer: LiveOffer) => {
      if (seen.current.has(offer.offer_id)) return; // duplicate alert prevention
      seen.current.add(offer.offer_id);
      setQueue((q) => (q.some((o) => o.offer_id === offer.offer_id) ? q : [...q, offer]));
      if (soundOn) chime();
      if ('vibrate' in navigator) navigator.vibrate?.([300, 150, 300]);
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        new Notification('New WORKFORCE job offer', { body: `${offer.job_title} — ₹${offer.wage}`, tag: offer.offer_id });
      }
    },
    [chime, soundOn]
  );

  useEffect(() => {
    api.getNotificationPrefs().then((p) => setSoundOn(p.sound_alerts !== false)).catch(() => {});
    const load = () => api.getLiveOffers().then((list) => list.forEach(announce)).catch(() => {});
    load();
    const poll = setInterval(load, 30_000);
    const s = getSocket();
    const remove = (p: { offer_id: string }) => setQueue((q) => q.filter((o) => o.offer_id !== p.offer_id));
    s?.on('offer:new', announce);
    s?.on('offer:expired', remove);
    s?.on('offer:withdrawn', remove);
    return () => {
      clearInterval(poll);
      s?.off('offer:new', announce);
      s?.off('offer:expired', remove);
      s?.off('offer:withdrawn', remove);
    };
  }, [announce]);

  useEffect(() => {
    if (!queue.length) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [queue.length]);

  // Auto-remove expired from view
  useEffect(() => {
    setQueue((q) => q.filter((o) => secondsLeft(o.expiry) > 0));
  }, [now]);

  const current = queue[0];
  if (!current && !result) return null;

  const respond = async (accept: boolean) => {
    if (!current) return;
    setBusy(true);
    try {
      if (accept) await api.acceptOffer(current.offer_id);
      else await api.rejectOffer(current.offer_id);
      setResult({ ok: true, text: accept ? 'Booking confirmed! Check your Bookings tab.' : 'Offer declined.' });
    } catch (e: any) {
      setResult({ ok: false, text: e.message });
    } finally {
      setBusy(false);
      setQueue((q) => q.slice(1));
      setTimeout(() => setResult(null), 3500);
    }
  };

  if (!current && result) {
    return (
      <div role="status" className={`fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-3 rounded-xl shadow-xl text-sm font-semibold ${result.ok ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
        {result.text}
      </div>
    );
  }

  const left = secondsLeft(current.expiry);
  const total = Math.max(left, 1);
  return (
    <div className="fixed inset-0 z-[60] bg-navy-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="offer-title" data-testid="incoming-offer-alert">
      <div className="w-full sm:max-w-md bg-white dark:bg-navy-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-[slideUp_.25s_ease-out]">
        <div className="bg-navy-800 text-white px-5 pt-5 pb-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
              <BellRing size={16} className="animate-bounce" /> Incoming job offer {queue.length > 1 && `(+${queue.length - 1} more)`}
            </span>
            <span data-testid="offer-countdown" className={`font-mono text-lg font-black ${left <= 15 ? 'text-amber-400' : 'text-white'}`}>
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="mt-3 h-1.5 bg-navy-700 rounded-full overflow-hidden">
            <div className="h-full bg-brand-blue transition-all duration-1000" style={{ width: `${Math.min(100, (left / Math.max(total, 120)) * 100)}%` }} />
          </div>
          <h2 id="offer-title" className="mt-4 text-2xl font-black leading-tight">{current.job_title}</h2>
          {current.employer_name && <p className="text-sm text-slate-300 mt-0.5">{current.employer_name}</p>}
        </div>
        <div className="p-5 grid grid-cols-2 gap-3 text-sm text-slate-700 dark:text-slate-200">
          <div className="flex items-center gap-2"><IndianRupee size={16} className="text-emerald-600" /><b className="text-lg">₹{current.wage}</b><span className="text-xs text-slate-500">{(current.payment_frequency || 'DAILY').toLowerCase()}</span></div>
          <div className="flex items-center gap-2"><MapPin size={16} className="text-brand-blue" />{current.location_name || 'Location shared on booking'}</div>
          <div className="flex items-center gap-2"><Clock size={16} className="text-slate-400" />{current.start_time?.slice(0, 5)}–{current.end_time?.slice(0, 5)}</div>
          <div className="flex items-center gap-2"><Users size={16} className="text-slate-400" />{current.workers_needed || 1} worker(s)</div>
          {current.date && <div className="flex items-center gap-2 col-span-2"><Briefcase size={16} className="text-slate-400" />{new Date(current.date).toLocaleDateString()}</div>}
          {!!current.skills?.length && (
            <div className="col-span-2 flex flex-wrap gap-1.5">
              {current.skills.map((s) => <span key={s} className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-navy-700 text-xs font-semibold">{s}</span>)}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 p-5 pt-0">
          <button data-testid="offer-reject-btn" disabled={busy} onClick={() => respond(false)} className="min-h-[56px] rounded-2xl border-2 border-slate-200 dark:border-navy-600 font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-navy-700 disabled:opacity-50">
            <X size={20} /> Reject
          </button>
          <button data-testid="offer-accept-btn" disabled={busy} onClick={() => respond(true)} className="min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-lg flex items-center justify-center gap-2 shadow-lg disabled:opacity-50">
            <Check size={22} /> Accept
          </button>
        </div>
        {'Notification' in window && Notification.permission === 'default' && (
          <button onClick={() => Notification.requestPermission()} className="w-full text-xs text-brand-blue font-semibold pb-4 hover:underline">
            Allow browser notifications for new offers
          </button>
        )}
      </div>
    </div>
  );
};
