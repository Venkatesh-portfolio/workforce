import React from 'react';
import { Link } from 'react-router-dom';

const SOCIAL = [
  { label: 'Facebook', url: (import.meta as any).env?.VITE_SOCIAL_FACEBOOK },
  { label: 'Instagram', url: (import.meta as any).env?.VITE_SOCIAL_INSTAGRAM },
  { label: 'LinkedIn', url: (import.meta as any).env?.VITE_SOCIAL_LINKEDIN },
  { label: 'YouTube', url: (import.meta as any).env?.VITE_SOCIAL_YOUTUBE },
].filter((s) => s.url);

const COLS: { h: string; links: [string, string][] }[] = [
  { h: 'Workers', links: [['Find Jobs', '/jobs'], ['For Workers', '/for-workers'], ['Phone Access', '/universal-access'], ['Register as Worker', '/register?role=WORKER']] },
  { h: 'Employers', links: [['Find Workers', '/find-workers'], ['For Employers', '/for-employers'], ['Business & Enterprise', '/business'], ['Register as Employer', '/register?role=EMPLOYER']] },
  { h: 'Company', links: [['About', '/about'], ['How it Works', '/how-it-works'], ['AI & Technology', '/ai-technology'], ['Careers', '/careers'], ['Blog & Updates', '/blog'], ['Contact Us', '/contact']] },
  { h: 'Help & Legal', links: [['Help Centre', '/help'], ['FAQ', '/faq'], ['Terms', '/terms'], ['Privacy', '/privacy'], ['Cookies', '/cookies'], ['Accessibility', '/accessibility']] },
];

export const Footer: React.FC = () => (
  <footer className="bg-navy-900 text-slate-300" data-testid="site-footer">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-[1.3fr_repeat(4,1fr)]">
      <div>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-brand-blue text-white flex items-center justify-center font-black">W</div>
          <span className="text-white font-black text-lg">WORKFORCE</span>
        </div>
        <p className="mt-3 text-sm">Find Work. Find Workers. Build Trust.</p>
        <p className="mt-2 text-xs text-slate-400">Launching in Karimnagar, Telangana.</p>
        {SOCIAL.length > 0 && (
          <div className="mt-4 flex gap-3 text-xs">
            {SOCIAL.map((s) => <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-white">{s.label}</a>)}
          </div>
        )}
      </div>
      {COLS.map((c) => (
        <nav key={c.h} aria-label={c.h}>
          <h2 className="text-white text-sm font-bold mb-3">{c.h}</h2>
          <ul className="space-y-2 text-sm">
            {c.links.map(([label, to]) => <li key={to}><Link to={to} className="hover:text-white">{label}</Link></li>)}
          </ul>
        </nav>
      ))}
    </div>
    <div className="border-t border-navy-700 py-4 text-center text-xs text-slate-500">© {new Date().getFullYear()} WORKFORCE. All rights reserved.</div>
  </footer>
);
