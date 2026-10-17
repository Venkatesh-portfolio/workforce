import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  Coins,
  FileCheck,
  Globe,
  MapPin,
  PhoneCall,
  Scale,
  ShieldCheck,
  Star,
  Users
} from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const LandingPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const handleQuickDemoLogin = async (role: 'WORKER' | 'EMPLOYER' | 'ADMIN') => {
    setDemoLoading(role);
    setDemoError(null);
    try {
      if (role === 'WORKER') {
        await login('worker@workforce.local', 'WorkerPass123!');
        navigate('/worker');
      } else if (role === 'EMPLOYER') {
        await login('employer@workforce.local', 'EmployerPass123!');
        navigate('/employer');
      } else if (role === 'ADMIN') {
        await login('admin@workforce.local', 'AdminPass123!');
        navigate('/admin');
      }
    } catch (err: any) {
      setDemoError(
        'Database setup required: Please ensure PostgreSQL is initialized and seeded (run npm run db:init && npm run db:seed).'
      );
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-navy-800 to-navy-900 text-white pt-16 pb-20 px-4 sm:px-6 lg:px-8 border-b border-navy-700">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-blue/20 border border-brand-blue/40 text-blue-300 text-xs font-semibold mb-6">
            <ShieldCheck size={14} className="text-brand-blue" />
            <span>Real Digital Workforce Marketplace — Persistent PostgreSQL State</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight">
            Find Work. Find Workers. <br className="hidden sm:inline" />
            <span className="text-brand-blue">Build Trust.</span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
            Directly connecting skilled Indian daily wage workers, helpers, and technicians with
            verified employers through transparent algorithmic matching, verified work history, and inclusive IVR telephony.
          </p>

          {/* Primary Action Buttons */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to={user ? (user.role === 'WORKER' ? '/worker' : '/employer') : '/register?role=WORKER'}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-white text-base shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2 min-h-[48px] transition"
            >
              <Briefcase size={20} />
              I'm a Worker — Find Jobs
            </Link>

            <Link
              to={user ? (user.role === 'EMPLOYER' ? '/employer' : '/worker') : '/register?role=EMPLOYER'}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-brand-blue hover:bg-blue-600 font-bold text-white text-base shadow-lg shadow-blue-900/30 flex items-center justify-center gap-2 min-h-[48px] transition"
            >
              <Users size={20} />
              I'm an Employer — Find Workers
            </Link>
          </div>

          {/* Quick Demo Accounts Banner */}
          <div className="mt-14 p-6 rounded-2xl bg-navy-800/80 border border-navy-700 max-w-4xl mx-auto text-left shadow-xl">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Award size={16} className="text-amber-400" />
                  Development Demo Accounts (One-Click Testing)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pre-seeded realistic accounts to test full end-to-end lifecycle without signup friction.
                </p>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-700/50 text-slate-300 font-mono">
                PASS: *Pass123!
              </span>
            </div>

            {demoError && (
              <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {demoError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Worker Card */}
              <button
                onClick={() => handleQuickDemoLogin('WORKER')}
                disabled={demoLoading !== null}
                className="p-3.5 rounded-xl bg-navy-700 hover:bg-navy-600 border border-navy-600 text-left transition flex flex-col justify-between group min-h-[48px]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-400 uppercase">Worker Demo</span>
                    <ArrowRight size={14} className="text-slate-400 group-hover:translate-x-1 transition" />
                  </div>
                  <div className="font-semibold text-white text-sm mt-1">Ramesh Kumar</div>
                  <div className="text-xs text-slate-400">Construction • Karimnagar • ₹600/day</div>
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-2 truncate">
                  worker@workforce.local
                </div>
              </button>

              {/* Employer Card */}
              <button
                onClick={() => handleQuickDemoLogin('EMPLOYER')}
                disabled={demoLoading !== null}
                className="p-3.5 rounded-xl bg-navy-700 hover:bg-navy-600 border border-navy-600 text-left transition flex flex-col justify-between group min-h-[48px]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-400 uppercase">Employer Demo</span>
                    <ArrowRight size={14} className="text-slate-400 group-hover:translate-x-1 transition" />
                  </div>
                  <div className="font-semibold text-white text-sm mt-1">ABC Construction</div>
                  <div className="text-xs text-slate-400">Ramesh Reddy • Karimnagar</div>
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-2 truncate">
                  employer@workforce.local
                </div>
              </button>

              {/* Admin Card */}
              <button
                onClick={() => handleQuickDemoLogin('ADMIN')}
                disabled={demoLoading !== null}
                className="p-3.5 rounded-xl bg-navy-700 hover:bg-navy-600 border border-navy-600 text-left transition flex flex-col justify-between group min-h-[48px]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase">Admin Demo</span>
                    <ArrowRight size={14} className="text-slate-400 group-hover:translate-x-1 transition" />
                  </div>
                  <div className="font-semibold text-white text-sm mt-1">Platform Operations</div>
                  <div className="text-xs text-slate-400">Live KPIs • Audit Trail • Disputes</div>
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-2 truncate">
                  admin@workforce.local
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Core Pillars: WORK, TRUST, ACCESS */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl font-extrabold text-navy-900 tracking-tight">
            Engineered For The Indian Labor Economy
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Eliminating middleman exploitation, non-payment, and guesswork with transparent algorithmic matchmaking and verifiable credibility.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Pillar 1: WORK */}
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-brand-blue flex items-center justify-center mb-6">
              <Briefcase size={24} />
            </div>
            <h3 className="text-xl font-bold text-navy-900 mb-3">1. WORK & Matching</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              Real mathematical matching engine weighing 5 key attributes rather than hardcoded scores:
            </p>
            <ul className="text-xs space-y-2 text-slate-700 font-medium">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-brand-blue" />
                <span><strong>Skills (40%)</strong>: Matched required competencies</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-brand-blue" />
                <span><strong>Location (20%)</strong>: Haversine distance (&lt;50 km)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-brand-blue" />
                <span><strong>Availability (15%)</strong>: Overlap & calendar check</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-brand-blue" />
                <span><strong>Wage (10%)</strong>: Fair market & worker preference</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-brand-blue" />
                <span><strong>Experience (15%)</strong>: Minimum tenure validation</span>
              </li>
            </ul>
          </div>

          {/* Pillar 2: TRUST */}
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-6">
              <ShieldCheck size={24} />
            </div>
            <h3 className="text-xl font-bold text-navy-900 mb-3">2. TRUST & Credibility</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              No fake slogans or arbitrary stars. Every trust metric is backed by database records:
            </p>
            <ul className="text-xs space-y-2 text-slate-700 font-medium">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600" />
                <span><strong>Verified Work History</strong>: Generated upon completion</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600" />
                <span><strong>Double-Blind Ratings</strong>: 1-5 stars with feedback</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600" />
                <span><strong>Dispute Resolution</strong>: Admin arbitrated protection</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600" />
                <span><strong>Cancellation Tracking</strong>: Real reliable accountability</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-600" />
                <span><strong>Transparent Badges</strong>: Real vs Testing verification</span>
              </li>
            </ul>
          </div>

          {/* Pillar 3: ACCESS */}
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center mb-6">
              <PhoneCall size={24} />
            </div>
            <h3 className="text-xl font-bold text-navy-900 mb-3">3. ACCESS & Inclusion</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              Built for every worker regardless of literacy or high-end smartphone access:
            </p>
            <ul className="text-xs space-y-2 text-slate-700 font-medium">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-amber-600" />
                <span><strong>Feature-Phone IVR Simulator</strong>: Keypad 1 (Accept) / 2 (Reject)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-amber-600" />
                <span><strong>Shared Backend Core</strong>: IVR triggers exact same OfferService</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-amber-600" />
                <span><strong>Multilingual UI</strong>: English, Telugu (తెలుగు), Hindi (हिंदी)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-amber-600" />
                <span><strong>AI Natural Language Parsing</strong>: "Need 3 helpers in Karimnagar"</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-amber-600" />
                <span><strong>Mobile First (360px+)</strong>: 44px+ accessible touch targets</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-navy-900 text-slate-400 py-8 border-t border-navy-800 text-xs text-center">
        <div className="max-w-7xl mx-auto px-4">
          <p className="font-semibold text-slate-300">
            WORKFORCE — "Find Work. Find Workers. Build Trust."
          </p>
          <p className="mt-1">
            Built with PostgreSQL, Express, TypeScript, and React. Production-grade architecture with real persistent relational state.
          </p>
        </div>
      </footer>
    </div>
  );
};
