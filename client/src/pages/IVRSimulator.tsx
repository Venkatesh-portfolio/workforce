import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Info,
  Phone,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

// Web Audio API tone generator for realistic DTMF beep feedback
function playDTMFTone(freq1: number, freq2: number, durationMs = 120) {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.frequency.value = freq1;
    osc2.frequency.value = freq2;

    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(ctx.currentTime + durationMs / 1000);
    osc2.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // Ignore audio context block if user hasn't interacted
  }
}

// DTMF standard frequencies
const DTMF_FREQS: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
};

export const IVRSimulator: React.FC = () => {
  const { user } = useAuth();

  // Settings & Caller ID states
  const [callerNumber, setCallerNumber] = useState('+919876543220');
  const [language, setLanguage] = useState<'en' | 'te' | 'hi'>('en');
  const [workersList, setWorkersList] = useState<any[]>([]);
  const [speechSynthesisEnabled, setSpeechSynthesisEnabled] = useState(false);

  // Active Call Session states
  const [callActive, setCallActive] = useState(false);
  const [callStatus, setCallStatus] = useState<'IDLE' | 'DIALING' | 'CONNECTED' | 'ENDED'>('IDLE');
  const [callSeconds, setCallSeconds] = useState(0);
  const [callId, setCallId] = useState<string | null>(null);
  const [identifiedWorker, setIdentifiedWorker] = useState<string | null>(null);
  const [voiceText, setVoiceText] = useState('');
  const [dtmfOptions, setDtmfOptions] = useState<any[]>([]);
  const [currentJob, setCurrentJob] = useState<any | null>(null);
  const [queueInfo, setQueueInfo] = useState<{ total: number; index: number } | null>(null);
  const [lastBookingConfirmed, setLastBookingConfirmed] = useState<any | null>(null);
  const [sessionTranscript, setSessionTranscript] = useState<
    Array<{ role: 'USER' | 'HOTLINE'; text: string; time: string }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerInfo, setProviderInfo] = useState<{
    provider: string;
    mode: 'SIMULATION' | 'REAL';
    configured: boolean;
    virtualNumber?: string;
  } | null>(null);

  const timerRef = useRef<any>(null);
  const transcriptBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api.getTelephoneProviderStatus()
      .then((res) => setProviderInfo(res))
      .catch(() => {});
  }, []);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessionTranscript]);

  // Call duration counter
  useEffect(() => {
    if (callStatus === 'CONNECTED') {
      timerRef.current = setInterval(() => {
        setCallSeconds((s) => s + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callStatus]);

  // Load registered workers list for quick selection
  useEffect(() => {
    api.getTelephoneWorkers()
      .then((res) => {
        if (res.workers && res.workers.length > 0) {
          setWorkersList(res.workers);
          // If logged-in user matches a worker phone, prefill that
          if (user?.role === 'WORKER') {
            const found = res.workers.find((w: any) => w.id === user.id);
            if (found && found.phone) {
              setCallerNumber(found.phone);
            }
          }
        }
      })
      .catch(() => {});
  }, [user]);

  // Physical keyboard DTMF shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!callActive) return;
      if (['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '*', '#'].includes(e.key)) {
        handleKeyPress(e.key);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [callActive, callId, language, loading]);

  // Web Speech API synthesiser helper
  const speakPrompt = (text: string, lang: 'en' | 'te' | 'hi') => {
    if (!speechSynthesisEnabled || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synth failure
    }
  };

  // 1. INITIATE TELEPHONE CALL (Simulate worker dialing hotline)
  const startCall = async () => {
    setErrorMsg(null);
    setLoading(true);
    setCallStatus('DIALING');
    setCallActive(true);
    setCallSeconds(0);
    setLastBookingConfirmed(null);
    setSessionTranscript([]);

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    try {
      // Play dial tone
      playDTMFTone(350, 440, 400);

      const res = await api.simulateIncomingCall({
        callerNumber,
        language,
      });

      setCallId(res.callId);
      setCallStatus('CONNECTED');
      setVoiceText(res.speech);
      setDtmfOptions(res.dtmfOptions || []);
      setIdentifiedWorker(res.workerName || (res.identified ? 'Verified Worker' : 'Unknown Caller'));

      if (res.currentJob) {
        setCurrentJob(res.currentJob);
        setQueueInfo({ total: res.totalInQueue || 1, index: res.currentIndex || 0 });
      } else {
        setCurrentJob(null);
      }

      setSessionTranscript([
        {
          role: 'USER',
          text: `Dialed 1800-WORKFORCE from ${callerNumber}`,
          time: now,
        },
        {
          role: 'HOTLINE',
          text: res.speech,
          time: now,
        },
      ]);

      speakPrompt(res.speech, language);

      if (res.endCall) {
        setCallStatus('ENDED');
        setCallActive(false);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Call failed to connect');
      setCallStatus('ENDED');
      setCallActive(false);
    } finally {
      setLoading(false);
    }
  };

  // 2. DTMF KEYPAD PRESS HANDLER
  const handleKeyPress = async (key: string) => {
    if (!callActive || !callId || loading) return;

    // Play DTMF tone
    const freqs = DTMF_FREQS[key];
    if (freqs) playDTMFTone(freqs[0], freqs[1], 150);

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setSessionTranscript((prev) => [
      ...prev,
      { role: 'USER', text: `Keypad [${key}] pressed`, time: now },
    ]);

    setLoading(true);
    try {
      const res = await api.simulateKeypad({
        callId,
        key,
        language,
      });

      setVoiceText(res.speech);
      setDtmfOptions(res.dtmfOptions || []);

      if (res.bookingConfirmed) {
        setLastBookingConfirmed({
          bookingId: res.bookingId,
          job: currentJob,
          wage: currentJob?.wage,
          locationName: currentJob?.locationName,
          reportingTime: currentJob?.startTime,
          reportingDate: currentJob?.date,
        });
      }

      if (res.currentJob) {
        setCurrentJob(res.currentJob);
        setQueueInfo({ total: res.totalInQueue || 1, index: res.currentIndex || 0 });
      }

      setSessionTranscript((prev) => [
        ...prev,
        { role: 'HOTLINE', text: res.speech, time: now },
      ]);

      speakPrompt(res.speech, language);

      if (res.endCall) {
        setCallStatus('ENDED');
        setCallActive(false);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error processing keypad response');
    } finally {
      setLoading(false);
    }
  };

  // 3. END CALL
  const endCall = async () => {
    if (speechSynthesisEnabled && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (callId && callActive) {
      await api.simulateKeypad({ callId, key: '0', language }).catch(() => {});
    }
    setCallStatus('ENDED');
    setCallActive(false);
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setSessionTranscript((prev) => [
      ...prev,
      { role: 'USER', text: 'Call ended by user (Hung up)', time: now },
    ]);
  };

  const formatCallDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Telephony Status & Mode Banner */}
      <div
        className={`mb-6 p-4 rounded-2xl border-2 font-bold text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm ${
          providerInfo?.mode === 'REAL'
            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-950'
            : 'bg-amber-500/10 border-amber-500/40 text-amber-950'
        }`}
      >
        <div className="flex items-center gap-2">
          {providerInfo?.mode === 'REAL' ? (
            <PhoneCall size={22} className="text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle size={22} className="text-amber-600 shrink-0" />
          )}
          <div>
            <span
              className={`uppercase tracking-wide font-black block sm:inline mr-2 ${
                providerInfo?.mode === 'REAL' ? 'text-emerald-900' : 'text-amber-900'
              }`}
            >
              {providerInfo?.mode === 'REAL'
                ? 'REAL TELEPHONE MODE (EXOTEL CARRIER)'
                : 'SIMULATION MODE — NO REAL CALL'}
            </span>
            <span
              className={`font-medium ${
                providerInfo?.mode === 'REAL' ? 'text-emerald-800' : 'text-amber-800'
              }`}
            >
              Universal Work Access for ANY mobile phone (Android, iPhone, Nokia, or basic keypad) via normal cellular voice call.
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
              providerInfo?.mode === 'REAL'
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-600 text-white'
            }`}
          >
            {providerInfo?.provider || 'SIMULATION'}
          </span>
          {providerInfo?.virtualNumber && (
            <span className="text-[11px] font-mono font-bold text-slate-700 bg-white/80 px-2 py-0.5 rounded border border-slate-300">
              {providerInfo.virtualNumber}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: SIMULATOR CONTROLS & WORKER SELECTION (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Caller Identity Selector */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-navy-900 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Phone size={16} className="text-emerald-600" />
                Caller Phone Number
              </span>
              <span className="text-[10px] bg-slate-100 text-slate-600 font-semibold px-2 py-0.5 rounded">
                Caller ID
              </span>
            </h2>

            {/* Quick Picker from Seeded Workers */}
            {workersList.length > 0 && (
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Quick Select Worker:
                </label>
                <select
                  aria-label="Quick select worker for phone simulation"
                  value={callerNumber}
                  onChange={(e) => setCallerNumber(e.target.value)}
                  disabled={callActive}
                  className="w-full text-xs font-semibold rounded-xl border border-slate-200 p-2.5 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
                >
                  {workersList.map((w) => (
                    <option key={w.id} value={w.phone}>
                      {w.name} ({w.phone}) — {w.preferred_wage ? `₹${w.preferred_wage}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Custom Phone Number input */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Custom Phone Number:
              </label>
              <input
                type="tel"
                value={callerNumber}
                onChange={(e) => setCallerNumber(e.target.value)}
                disabled={callActive}
                placeholder="+919876543220"
                className="w-full text-xs font-mono font-bold rounded-xl border border-slate-200 p-2.5 bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              />
            </div>

            {/* Telecom Language Picker */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Hotline Spoken Language:
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { code: 'en', label: 'English' },
                  { code: 'te', label: 'తెలుగు' },
                  { code: 'hi', label: 'हिंदी' },
                ].map((l) => (
                  <button
                    key={l.code}
                    onClick={() => setLanguage(l.code as any)}
                    disabled={callActive}
                    className={`py-2 text-xs font-bold rounded-xl border transition ${
                      language === l.code
                        ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-50'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Audio Voice Speech Synthesizer Toggle */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                {speechSynthesisEnabled ? (
                  <Volume2 size={15} className="text-emerald-600" />
                ) : (
                  <VolumeX size={15} className="text-slate-400" />
                )}
                Hear Spoken Voice Audio
              </span>
              <button
                onClick={() => setSpeechSynthesisEnabled(!speechSynthesisEnabled)}
                className={`px-3 py-1 text-xs font-bold rounded-lg border transition ${
                  speechSynthesisEnabled
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {speechSynthesisEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Quick Guide / Instructions Card */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs text-slate-700 space-y-2.5">
            <h3 className="font-bold text-navy-900 flex items-center gap-1.5 text-xs">
              <Info size={14} className="text-brand-blue" />
              How Universal Voice Works
            </h3>
            <ol className="list-decimal list-inside space-y-1 text-slate-600 text-[11px] leading-relaxed">
              <li>Worker dials the <strong>1800-WORKFORCE</strong> toll-free hotline from any basic phone.</li>
              <li>Caller ID matches the worker record in PostgreSQL database.</li>
              <li>MatchingService scans database for available jobs matching skill and location.</li>
              <li>Job details are read out clearly with location, wages, and start time.</li>
              <li>Worker presses <strong>1 to Accept</strong>, instantly triggering <code>OfferService.acceptOffer()</code>.</li>
            </ol>
          </div>
        </div>

        {/* CENTER COLUMN: NOKIA / BASIC PHONE HARDWARE SIMULATOR (4 cols) */}
        <div className="lg:col-span-4 flex justify-center">
          <div className="bg-slate-900 text-white rounded-[44px] p-5 shadow-2xl border-4 border-slate-700 w-full max-w-[340px] relative">
            {/* Nokia Top Speaker Earpiece Grille */}
            <div className="w-16 h-1.5 bg-slate-700 rounded-full mx-auto mb-3" />

            {/* Brand Logo on Bezel */}
            <div className="text-center text-[10px] tracking-[0.25em] font-black text-slate-400 mb-2">
              WORKFORCE • 2G
            </div>

            {/* Backlit Monochrome Greenish LCD Screen */}
            <div className="bg-[#0f2b1d] text-[#6ee7b7] p-3.5 rounded-2xl font-mono text-xs border-2 border-[#1e4e37] shadow-inner min-h-[220px] flex flex-col justify-between select-none">
              {/* Screen Top Status Bar */}
              <div className="flex items-center justify-between border-b border-[#1e4e37] pb-1 text-[10px] text-[#34d399] font-bold">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse" />
                  AIRTEL 2G
                </span>
                <span>
                  {callStatus === 'CONNECTED'
                    ? `REC ${formatCallDuration(callSeconds)}`
                    : callStatus}
                </span>
                <span>{language.toUpperCase()}</span>
              </div>

              {/* Screen Body Content */}
              <div className="py-2.5 flex-1 flex flex-col justify-center">
                {callStatus === 'CONNECTED' ? (
                  <div className="space-y-1.5">
                    {/* Caller Header */}
                    <div className="text-[10px] text-[#34d399] font-bold border-b border-[#1e4e37]/60 pb-1">
                      USER: {identifiedWorker || 'Identified Worker'}
                    </div>

                    {/* Job Card on Screen */}
                    {currentJob && (
                      <div className="bg-[#0b1f15] p-2 rounded border border-[#1e4e37] text-[10px] leading-tight space-y-0.5">
                        <div className="font-bold text-[#a7f3d0] truncate">{currentJob.title}</div>
                        <div className="text-[#6ee7b7]">Wage: ₹{currentJob.wage}/day</div>
                        <div className="text-[#34d399] truncate">Loc: {currentJob.locationName}</div>
                        <div className="text-[#34d399]">Time: {currentJob.startTime} • {currentJob.date}</div>
                        {queueInfo && (
                          <div className="text-[9px] text-[#6ee7b7]/80 text-right">
                            Job {queueInfo.index + 1} of {queueInfo.total}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Spoken Prompt Subtitle */}
                    <div className="text-[10.5px] leading-snug line-clamp-4 text-emerald-100 font-sans italic">
                      "{voiceText}"
                    </div>
                  </div>
                ) : callStatus === 'DIALING' ? (
                  <div className="text-center py-6 space-y-2">
                    <div className="animate-spin w-6 h-6 border-2 border-[#34d399] border-t-transparent rounded-full mx-auto" />
                    <div className="text-xs font-bold text-[#34d399]">CALLING HOTLINE...</div>
                    <div className="text-[10px] text-[#6ee7b7]">1800-WORKFORCE</div>
                  </div>
                ) : (
                  <div className="text-center py-6 space-y-2">
                    <Phone size={28} className="mx-auto text-[#34d399]/60" />
                    <div className="text-xs font-bold text-[#34d399]">WORKFORCE HOTLINE</div>
                    <div className="text-[10px] text-[#6ee7b7]/80">Press GREEN button to call</div>
                    <div className="text-[9px] text-[#6ee7b7]/60 font-mono">{callerNumber}</div>
                  </div>
                )}
              </div>

              {/* Screen Bottom Key Guide */}
              <div className="border-t border-[#1e4e37] pt-1 text-[9.5px] text-[#34d399] flex justify-between font-bold">
                {callStatus === 'CONNECTED' ? (
                  <>
                    <span>1:ACCEPT 2:REJ</span>
                    <span>3:NEXT 0:END</span>
                  </>
                ) : (
                  <>
                    <span>PRESS CALL</span>
                    <span>STANDBY</span>
                  </>
                )}
              </div>
            </div>

            {/* Error Message Toast */}
            {errorMsg && (
              <div className="mt-2 p-2 rounded-xl bg-red-950 border border-red-800 text-red-300 text-[10px] font-bold text-center">
                {errorMsg}
              </div>
            )}

            {/* Navigation & Soft Keys */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                onClick={startCall}
                disabled={callActive || loading}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md disabled:opacity-40 min-h-[44px] transition"
              >
                <PhoneCall size={16} />
                CALL
              </button>
              <button
                onClick={endCall}
                disabled={!callActive || loading}
                className="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 active:bg-red-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md disabled:opacity-40 min-h-[44px] transition"
              >
                <PhoneOff size={16} />
                END
              </button>
            </div>

            {/* Numeric DTMF Keypad Grid (1..9, *, 0, #) */}
            <div className="grid grid-cols-3 gap-2 mt-3">
              {[
                { k: '1', sub: 'Accept' },
                { k: '2', sub: 'Reject' },
                { k: '3', sub: 'Next Job' },
                { k: '4', sub: 'GHI' },
                { k: '5', sub: 'JKL' },
                { k: '6', sub: 'MNO' },
                { k: '7', sub: 'PQRS' },
                { k: '8', sub: 'TUV' },
                { k: '9', sub: 'Repeat' },
                { k: '*', sub: 'Lang' },
                { k: '0', sub: 'End Call' },
                { k: '#', sub: 'Help' },
              ].map((b) => (
                <button
                  key={b.k}
                  onClick={() => handleKeyPress(b.k)}
                  disabled={!callActive || loading}
                  className={`py-2 rounded-xl text-white font-black flex flex-col items-center justify-center border shadow transition min-h-[50px] ${
                    b.k === '1' && callActive
                      ? 'bg-emerald-900/90 border-emerald-500 hover:bg-emerald-800 ring-2 ring-emerald-500/50'
                      : b.k === '2' && callActive
                      ? 'bg-red-950/80 border-red-700 hover:bg-red-900'
                      : b.k === '0' && callActive
                      ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                      : 'bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border-slate-700'
                  } disabled:opacity-30`}
                >
                  <span className="text-base leading-none">{b.k}</span>
                  <span className="text-[8px] font-semibold text-slate-400 uppercase tracking-tighter mt-0.5">
                    {b.sub}
                  </span>
                </button>
              ))}
            </div>

            {/* Nokia Bottom Microphone Hole */}
            <div className="w-2 h-2 bg-slate-800 rounded-full mx-auto mt-4" />
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE TRANSCRIPT & BOOKING VERIFICATION (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Booking Confirmation Card (When worker presses 1) */}
          {lastBookingConfirmed && (
            <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 shadow-sm space-y-3 animate-in fade-in">
              <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
                <CheckCircle2 size={18} className="text-emerald-600" />
                <span>Job Booked via Telephone!</span>
              </div>
              <div className="text-xs text-emerald-900 space-y-1 bg-white/80 p-3 rounded-xl border border-emerald-200">
                <div className="font-bold text-sm text-navy-900">{lastBookingConfirmed.job?.title}</div>
                <div><strong>Wage:</strong> ₹{lastBookingConfirmed.wage}/day (Atomic lock reserved)</div>
                <div><strong>Location:</strong> {lastBookingConfirmed.locationName}</div>
                <div><strong>Date &amp; Time:</strong> {lastBookingConfirmed.reportingDate} at {lastBookingConfirmed.reportingTime}</div>
                <div className="text-[10px] font-mono text-slate-500 pt-1 border-t border-emerald-100">
                  Booking ID: {lastBookingConfirmed.bookingId}
                </div>
              </div>
              <div className="flex gap-2">
                <Link
                  to="/worker/activity?tab=active"
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs text-center flex items-center justify-center gap-1.5 shadow transition"
                >
                  <ExternalLink size={14} />
                  View in Worker Dashboard
                </Link>
              </div>
            </div>
          )}

          {/* Live Session Audit Transcript */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Sparkles size={16} className="text-brand-blue" />
                Live Call Transcript
              </h3>
              <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-300">
                DB Persisted
              </span>
            </div>

            <div className="bg-slate-950 text-slate-100 p-3.5 rounded-xl font-mono text-xs max-h-96 overflow-y-auto space-y-2.5 border border-slate-800">
              {sessionTranscript.length === 0 ? (
                <div className="text-slate-500 italic text-center py-8">
                  No active call. Select a worker and press CALL to start simulation.
                </div>
              ) : (
                sessionTranscript.map((entry, idx) => (
                  <div
                    key={idx}
                    className={`p-2 rounded-lg text-[11px] leading-relaxed ${
                      entry.role === 'USER'
                        ? 'bg-slate-800 text-emerald-300 ml-4 border-l-2 border-emerald-500'
                        : 'bg-slate-900 text-slate-200 mr-4 border-l-2 border-blue-500'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] text-slate-400 mb-0.5">
                      <span className="font-bold uppercase tracking-wider">{entry.role}</span>
                      <span>{entry.time}</span>
                    </div>
                    <div>{entry.text}</div>
                  </div>
                ))
              )}
              <div ref={transcriptBottomRef} />
            </div>

            <div className="text-[11px] text-slate-500 leading-tight">
              <strong>Audit Trail:</strong> Every call attempt, caller ID, DTMF press, and acceptance is recorded in <code>telephone_calls</code> and <code>audit_logs</code>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
