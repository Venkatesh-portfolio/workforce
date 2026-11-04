import { Briefcase, Clock, IndianRupee, MapPin, Search, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useSeo } from '../../hooks/useSeo';

/** Public job board: real open jobs from the backend. Employer contact details stay private until booking. */
export const FindJobsPublic: React.FC = () => {
  const [jobs, setJobs] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState('');
  const [minWage, setMinWage] = useState('');

  useSeo({
    title: 'Find Jobs',
    description: 'Browse open jobs in Karimnagar and Telangana — electricians, construction, farm work, drivers and more, with wages shown upfront.',
    jsonLd: jobs?.length
      ? { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: jobs.slice(0, 20).map((j, i) => ({ '@type': 'ListItem', position: i + 1, name: j.title })) }
      : undefined,
  });

  useEffect(() => {
    api.getLocations().then(setLocations).catch(() => {});
  }, []);

  useEffect(() => {
    setJobs(null);
    const params: Record<string, string> = {};
    if (loc) params.location_id = loc;
    if (minWage) params.min_wage = minWage;
    api.getJobs(params).then(setJobs).catch((e) => { setError(e.message); setJobs([]); });
  }, [loc, minWage]);

  const visible = (jobs || []).filter((j) => !q || `${j.title} ${j.category}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="flex-1 bg-slate-50 dark:bg-navy-950">
      <section className="bg-navy-800 text-white">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <h1 className="text-3xl sm:text-4xl font-black">Find Jobs</h1>
          <p className="text-slate-300 mt-2">Real open jobs posted by employers on WORKFORCE.</p>
          <div className="mt-6 grid sm:grid-cols-[1fr_200px_160px] gap-2">
            <label className="relative">
              <span className="sr-only">Search jobs</span>
              <Search size={18} className="absolute left-3 top-3.5 text-slate-400" />
              <input data-testid="public-job-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Job title or skill, e.g. Electrician" className="w-full pl-10 pr-3 py-3 rounded-xl text-slate-900 min-h-[48px]" />
            </label>
            <select aria-label="Location" value={loc} onChange={(e) => setLoc(e.target.value)} className="rounded-xl px-3 text-slate-900 min-h-[48px]">
              <option value="">All locations</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select aria-label="Minimum wage" value={minWage} onChange={(e) => setMinWage(e.target.value)} className="rounded-xl px-3 text-slate-900 min-h-[48px]">
              <option value="">Any wage</option>
              {[400, 600, 800, 1000].map((w) => <option key={w} value={w}>₹{w}+</option>)}
            </select>
          </div>
        </div>
      </section>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {error && <p className="text-red-600 text-sm mb-4">Could not load jobs: {error}</p>}
        {jobs === null ? (
          <div className="grid md:grid-cols-2 gap-4">{[1, 2, 3, 4].map((i) => <div key={i} className="h-40 rounded-2xl bg-slate-200 dark:bg-navy-800 animate-pulse" />)}</div>
        ) : visible.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <Briefcase size={40} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold">No open jobs match your filters right now.</p>
            <p className="text-sm">Register to get instant offers when new jobs are posted.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {visible.map((j) => (
              <article key={j.id} className="rounded-2xl bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 p-5" data-testid="public-job-card">
                <div className="flex justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-lg text-navy-900 dark:text-white">{j.title}</h2>
                    <p className="text-xs text-slate-500">{j.category} · {j.employer_name}</p>
                  </div>
                  <span className="text-emerald-700 dark:text-emerald-400 font-black flex items-center"><IndianRupee size={16} />{Number(j.wage).toFixed(0)}<span className="text-xs font-medium ml-1">/{String(j.payment_frequency || 'DAILY').toLowerCase()}</span></span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1"><MapPin size={14} />{j.location_name || 'Location on request'}</span>
                  <span className="flex items-center gap-1"><Clock size={14} />{new Date(j.date).toLocaleDateString()} · {j.start_time?.slice(0, 5)}–{j.end_time?.slice(0, 5)}</span>
                  <span className="flex items-center gap-1"><Users size={14} />{j.workers_needed - j.workers_confirmed} open of {j.workers_needed}</span>
                </div>
                <Link to="/register?role=WORKER" className="mt-4 inline-flex min-h-[44px] items-center px-4 rounded-xl bg-brand-blue text-white text-sm font-bold">Apply — register free</Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const FindWorkersPublic: React.FC = () => {
  useSeo({ title: 'Find Workers', description: 'Hire verified electricians, plumbers, painters, drivers, construction and farm workers with AI matching.' });
  return (
    <div className="flex-1 bg-white dark:bg-navy-950">
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 className="text-3xl sm:text-5xl font-black text-navy-900 dark:text-white">Find Workers</h1>
        <p className="mt-4 text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">To protect workers' privacy, worker profiles are visible only to registered employers. Post a job and WORKFORCE will match and dispatch offers to suitable available workers automatically.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/register?role=EMPLOYER" className="px-6 py-3 rounded-xl bg-brand-blue text-white font-bold min-h-[48px]">Register as Employer</Link>
          <Link to="/login" className="px-6 py-3 rounded-xl border-2 border-navy-800 dark:border-white text-navy-800 dark:text-white font-bold min-h-[48px]">Employer Login</Link>
        </div>
      </div>
    </div>
  );
};
