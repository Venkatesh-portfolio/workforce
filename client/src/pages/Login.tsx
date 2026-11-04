import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, Smartphone } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSeo } from '../hooks/useSeo';

export const dashboardFor = (role?: string) =>
  role === 'WORKER' ? '/worker' : role === 'EMPLOYER' ? '/employer' : role === 'SUPER_ADMIN' ? '/superadmin' : role === 'ADMIN' ? '/admin' : '/';

const inputCls =
  'w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-navy-600 dark:bg-navy-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent min-h-[44px]';

export const Login: React.FC = () => {
  const { t } = useTranslation();
  const { login, loginWithOtp, user } = useAuth();
  const navigate = useNavigate();
  useSeo({ title: 'Login', description: 'Log in to your WORKFORCE account with mobile OTP or email and password.', noindex: true });

  const [mode, setMode] = useState<'password' | 'otp' | 'reset'>('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<any>(null);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await fn();
    } catch (err: any) {
      setError(err.message || 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const submitPassword = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => login(identifier, password));
  };

  const sendCode = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const res = mode === 'reset' ? await api.requestPasswordReset(phone) : await api.requestOtp(phone);
      setChallenge(res);
      setInfo(res.message);
    });
  };

  const verifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (mode === 'reset') {
        const r = await api.resetPassword({ challengeId: challenge.challengeId, code, newPassword });
        setMode('password');
        setChallenge(null);
        setCode('');
        setInfo(r.message);
      } else {
        await loginWithOtp(challenge.challengeId, code);
      }
    });
  };

  React.useEffect(() => {
    if (user) navigate(dashboardFor(user.role));
  }, [user, navigate]);

  const switchMode = (m: 'password' | 'otp' | 'reset') => {
    setMode(m);
    setChallenge(null);
    setCode('');
    setError(null);
    setInfo(null);
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center p-4 bg-slate-50 dark:bg-navy-950">
      <div className="w-full max-w-md bg-white dark:bg-navy-800 rounded-2xl shadow-xl border border-slate-200 dark:border-navy-700 p-8">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-brand-blue/10 text-brand-blue flex items-center justify-center mx-auto mb-3 font-black text-2xl">W</div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white tracking-tight">{mode === 'reset' ? 'Reset password' : t('login')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Access your verified WORKFORCE account</p>
        </div>

        {mode !== 'reset' && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-navy-900 rounded-xl mb-5" role="tablist">
            {(['otp', 'password'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                data-testid={`login-mode-${m}`}
                onClick={() => switchMode(m)}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 min-h-[40px] ${mode === m ? 'bg-white dark:bg-navy-700 text-navy-900 dark:text-white shadow' : 'text-slate-500'}`}
              >
                {m === 'otp' ? <Smartphone size={14} /> : <Mail size={14} />}
                {m === 'otp' ? 'Mobile OTP' : 'Email / Password'}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div data-testid="login-error" className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {info && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{info}</div>}

        {mode === 'password' && (
          <form onSubmit={submitPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Email or Phone Number</label>
              <div className="relative">
                <input data-testid="login-identifier" type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="yourname@gmail.com or 98XXXXXXXX" className={inputCls} />
                <Mail size={18} className="absolute left-3.5 top-3 text-slate-400" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Password</label>
              <div className="relative">
                <input data-testid="login-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputCls} />
                <Lock size={18} className="absolute left-3.5 top-3 text-slate-400" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-3 text-slate-400" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <button data-testid="login-submit" type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-brand-blue hover:bg-blue-600 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 min-h-[48px] disabled:opacity-50">
              {loading ? 'Authenticating...' : t('login')} <ArrowRight size={16} />
            </button>
            <button type="button" onClick={() => switchMode('reset')} className="w-full text-xs text-brand-blue font-semibold hover:underline">Forgot password?</button>
          </form>
        )}

        {(mode === 'otp' || mode === 'reset') && !challenge && (
          <form onSubmit={sendCode} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Registered mobile number</label>
              <div className="relative">
                <input data-testid="otp-phone" type="tel" inputMode="numeric" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" className={inputCls} />
                <Smartphone size={18} className="absolute left-3.5 top-3 text-slate-400" />
              </div>
            </div>
            <button data-testid="otp-send" type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-brand-blue text-white font-bold text-sm min-h-[48px] disabled:opacity-50">
              {loading ? 'Sending...' : 'Send verification code'}
            </button>
            {mode === 'reset' && <button type="button" onClick={() => switchMode('password')} className="w-full text-xs text-slate-500 hover:underline">Back to login</button>}
          </form>
        )}

        {(mode === 'otp' || mode === 'reset') && challenge && (
          <form onSubmit={verifyCode} className="space-y-4">
            {challenge.devCode && (
              <div data-testid="otp-dev-code" className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs">
                <b>DEVELOPMENT MODE</b> — no SMS was sent. Test code: <span className="font-mono font-bold">{challenge.devCode}</span>
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">6-digit code</label>
              <div className="relative">
                <input data-testid="otp-code" inputMode="numeric" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={`${inputCls} tracking-[0.4em] font-mono`} />
                <KeyRound size={18} className="absolute left-3.5 top-3 text-slate-400" />
              </div>
            </div>
            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">New password (min 8)</label>
                <input type="password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputCls.replace('pl-10', 'pl-4')} />
              </div>
            )}
            <button data-testid="otp-verify" type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-brand-blue text-white font-bold text-sm min-h-[48px] disabled:opacity-50">
              {loading ? 'Verifying...' : mode === 'reset' ? 'Update password' : 'Verify & log in'}
            </button>
            <button type="button" onClick={() => setChallenge(null)} className="w-full text-xs text-slate-500 hover:underline">Use a different number</button>
          </form>
        )}

        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-navy-700 text-center text-xs text-slate-500">
          Don't have an account?{' '}
          <Link to="/register" className="font-bold text-brand-blue hover:underline">{t('register')} here</Link>
        </div>
      </div>
    </div>
  );
};
