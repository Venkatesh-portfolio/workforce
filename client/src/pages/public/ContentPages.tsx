import { ArrowRight, CheckCircle2 } from 'lucide-react';
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSeo } from '../../hooks/useSeo';

interface Section { h: string; p?: string; list?: string[] }
interface PageDef { title: string; description: string; kicker: string; sections: Section[]; cta?: { label: string; to: string }[]; noindex?: boolean }

const CONTACT_EMAIL = (import.meta as any).env?.VITE_CONTACT_EMAIL || '';
const CONTACT_PHONE = (import.meta as any).env?.VITE_CONTACT_PHONE || '';
const IVR_NUMBER = (import.meta as any).env?.VITE_IVR_NUMBER || '';
const LEGAL_NOTE = 'This document is a working draft prepared for WORKFORCE and must be reviewed by a qualified legal professional before public launch.';

export const PAGES: Record<string, PageDef> = {
  about: {
    title: 'About WORKFORCE', kicker: 'Our mission',
    description: 'WORKFORCE is an AI-powered employment marketplace founded by Venkatesh, starting in Karimnagar, Telangana.',
    sections: [
      { h: 'Why we exist', p: 'Too many workers depend on middlemen to find a day of work, and too many employers cannot find reliable people when they need them. WORKFORCE connects workers and employers directly, shows wages openly and keeps a trusted record of every booking.' },
      { h: 'Founder', p: 'WORKFORCE was founded by Venkatesh with a simple belief: everyone who wants to work should be able to find work — with or without a smartphone.' },
      { h: 'Where we start', p: 'We are launching first in Karimnagar, Telangana, and plan to expand across Telangana, India and international markets including the UAE, Saudi Arabia, Qatar and Singapore.' },
      { h: 'What we value', list: ['Direct connections, fewer intermediaries', 'Transparent wages before work begins', 'Trust built through verification and two-way ratings', 'Access for every worker — including by ordinary phone call'] },
    ],
    cta: [{ label: 'Find Work', to: '/jobs' }, { label: 'Hire Workers', to: '/register?role=EMPLOYER' }],
  },
  'how-it-works': {
    title: 'How WORKFORCE Works', kicker: 'Simple for everyone',
    description: 'Post a job, get AI-matched workers, receive time-boxed offers, confirm bookings and complete work with ratings.',
    sections: [
      { h: 'For workers', list: ['Register with your mobile number and choose your skills', 'Set your expected wage, location and availability', 'Receive job offers instantly — accept or reject before the countdown ends', 'Check in on the job day, complete the work and get rated'] },
      { h: 'For employers', list: ['Post a job with wage, hours, location and skills — AI can help write the description', 'WORKFORCE matches suitable available workers and sends them offers automatically', 'The first workers to accept are booked — overbooking is prevented by the system', 'Mark work complete, record payment and rate the worker'] },
      { h: 'By phone', p: 'Workers without a smartphone can call the WORKFORCE number, choose Telugu, Hindi or English, hear real open jobs near them and press 1 to accept.' },
    ],
    cta: [{ label: 'Register as Worker', to: '/register?role=WORKER' }, { label: 'Register as Employer', to: '/register?role=EMPLOYER' }],
  },
  'for-workers': {
    title: 'For Workers', kicker: 'Find work near you',
    description: 'Electricians, plumbers, painters, drivers, farm, construction and daily-wage workers: find jobs with clear wages on WORKFORCE.',
    sections: [
      { h: 'Who can join', p: 'Skilled, semi-skilled and unskilled workers — daily-wage, agricultural, construction, delivery, drivers, electricians, plumbers, painters, carpenters, mechanics, security, cleaning, manufacturing, hospitality and professional service providers.' },
      { h: 'What you get', list: ['Job offers matched to your skills, location and wage', 'Wage and working hours shown before you accept', 'Your own booking history and earnings records', 'Ratings that build your reputation with employers', 'Support in Telugu, Hindi and English'] },
      { h: 'Your privacy', p: 'Your identity documents are never shown to employers. Employers only see the profile details needed to hire you.' },
    ],
    cta: [{ label: 'Register as Worker', to: '/register?role=WORKER' }, { label: 'Find Jobs', to: '/jobs' }],
  },
  'for-employers': {
    title: 'For Employers', kicker: 'Hire reliable workers fast',
    description: 'Households, farmers, contractors and businesses can hire verified workers quickly with AI matching on WORKFORCE.',
    sections: [
      { h: 'Who hires on WORKFORCE', p: 'Households, individuals, farmers, contractors, small businesses, construction companies and enterprises.' },
      { h: 'How hiring works', list: ['Post a job in minutes, or describe it in plain words and let AI fill the form', 'Automatic dispatch sends offers to the best-matched available workers', 'See match scores with clear explanations (skills, distance, availability, wage, experience)', 'Manage attendance, completion, payment records and ratings in one place', 'Rehire workers you trust'] },
    ],
    cta: [{ label: 'Register as Employer', to: '/register?role=EMPLOYER' }, { label: 'Find Workers', to: '/find-workers' }],
  },
  business: {
    title: 'Business & Enterprise', kicker: 'Workforce at scale',
    description: 'Multi-site hiring, recruitment partner programmes and enterprise subscriptions on WORKFORCE.',
    sections: [
      { h: 'Built for volume', list: ['Post multi-worker jobs with automatic dispatch rounds', 'Hiring analytics and booking history per site', 'Recruitment partner role for agencies that place workers', 'Priority dispatch with Pro membership'] },
      { h: 'Talk to us', p: 'Enterprise plans are being prepared. Contact us through the Contact page to discuss your needs.' },
    ],
    cta: [{ label: 'Contact Us', to: '/contact' }],
  },
  'ai-technology': {
    title: 'AI & Technology', kicker: 'How the matching works',
    description: 'WORKFORCE matching scores skills, location, availability, wage and experience using real profile and job data.',
    sections: [
      { h: 'Match score', p: 'Each worker–job pair gets a score from real database records. Default weights: skills 40%, location 20%, availability 15%, wage compatibility 10%, experience 15%. Weights are configurable by the platform team.' },
      { h: 'Explanations, not black boxes', p: 'Every match shows why — for example “Within 4 km”, “Meets requirement (5 ≥ 3 yrs)”, or “Schedule conflict”.' },
      { h: 'Dispatch engine', p: 'When a job is published, offers go to the top eligible workers with a countdown. Expired or rejected offers trigger the next round automatically until the job is filled.' },
      { h: 'Safety rules', list: ['No invented jobs, wages or availability — all answers come from the backend', 'Acceptance is transaction-safe so a job is never overbooked', 'AI assistance is labelled; template fallbacks are clearly marked'] },
    ],
  },
  'universal-access': {
    title: 'Universal Work Access', kicker: 'Jobs by ordinary phone call',
    description: 'Workers without smartphones or internet can find and accept jobs by calling WORKFORCE in Telugu, Hindi or English.',
    sections: [
      { h: 'How it works', list: ['Call the WORKFORCE number from any phone', 'Choose Telugu, Hindi or English', 'Hear real open jobs: work, location, wage and hours', 'Press 1 to accept, 2 to skip — the system confirms only if the position is still open'] },
      { h: 'Job alerts by call', p: 'Workers who opt in can receive an automatic call when a matching job is posted. You can opt out at any time.' },
      { h: 'Status', p: IVR_NUMBER ? `Call ${IVR_NUMBER}.` : 'The public telephone number will be announced at launch. You can try the phone experience now in the simulator (no real call is placed).' },
    ],
    cta: [{ label: 'Try the phone simulator', to: '/ivr' }],
  },
  contact: {
    title: 'Contact Us', kicker: 'We are here to help',
    description: 'Contact the WORKFORCE team.',
    sections: [
      { h: 'Reach us', list: [CONTACT_EMAIL ? `Email: ${CONTACT_EMAIL}` : 'Email: to be configured (VITE_CONTACT_EMAIL)', CONTACT_PHONE ? `Phone: ${CONTACT_PHONE}` : 'Phone: to be configured (VITE_CONTACT_PHONE)', 'Registered users can raise a support ticket from the Help Centre and track replies.'] },
    ],
    cta: [{ label: 'Open Help Centre', to: '/help' }],
  },
  help: {
    title: 'Help Centre', kicker: 'Support',
    description: 'Get help with accounts, jobs, bookings, payments and phone access on WORKFORCE.',
    sections: [
      { h: 'Popular topics', list: ['Logging in with mobile OTP', 'Accepting or rejecting a job offer', 'Cancelling a booking and the cancellation policy', 'Payment records and disputes', 'Turning phone job alerts on or off'] },
      { h: 'Need more help?', p: 'Log in and open “Support” to create a ticket. Our team replies inside the app and you will get a notification.' },
    ],
    cta: [{ label: 'Create a support ticket', to: '/support' }, { label: 'Read FAQs', to: '/faq' }],
  },
  faq: {
    title: 'Frequently Asked Questions', kicker: 'FAQ',
    description: 'Answers to common questions about WORKFORCE for workers and employers.',
    sections: [
      { h: 'Is WORKFORCE free for workers?', p: 'Yes. Workers can register, receive offers and accept jobs without paying.' },
      { h: 'How long does a job offer stay open?', p: 'Each automatic offer has a countdown (2 minutes by default). If it expires, the next matched worker is offered the job.' },
      { h: 'Can two workers accept the same last position?', p: 'No. Acceptance is checked inside a database transaction; only one worker can take the final position.' },
      { h: 'I do not have a smartphone. Can I use WORKFORCE?', p: 'Yes — by ordinary phone call in Telugu, Hindi or English (see Universal Work Access).' },
      { h: 'Are payments processed by WORKFORCE?', p: 'Not yet. Payment records in the app are clearly marked as demo records until a licensed payment gateway is activated.' },
      { h: 'How do I delete my account?', p: 'Go to Account settings and submit a deletion request. Our team processes it and confirms.' },
    ],
  },
  careers: {
    title: 'Careers', kicker: 'Join the team',
    description: 'Careers at WORKFORCE.',
    sections: [{ h: 'Open roles', p: 'There are no open positions listed right now. Check back soon or reach out via the Contact page.' }],
  },
  blog: {
    title: 'Blog & Updates', kicker: 'News',
    description: 'Product updates from WORKFORCE.',
    sections: [{ h: 'Coming soon', p: 'Product updates and launch news will be published here.' }],
  },
  terms: {
    title: 'Terms and Conditions', kicker: 'Legal',
    description: 'WORKFORCE terms and conditions.',
    sections: [
      { h: 'Draft notice', p: LEGAL_NOTE },
      { h: 'Marketplace role', p: 'WORKFORCE provides a platform that connects workers and employers. Employment terms (work, wage, hours) are agreed between the worker and employer and recorded in a work agreement.' },
      { h: 'Accounts', list: ['Provide accurate information and keep your login secure', 'One account per person; admin roles cannot be self-assigned', 'Accounts may be suspended for fraud, abuse or safety concerns'] },
      { h: 'Bookings & cancellations', p: 'Accepted offers become bookings. Late cancellations are recorded on trust profiles according to the published policy.' },
      { h: 'Payments', p: 'Until a payment gateway is activated, payment entries are records only and do not move money.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy', kicker: 'Legal',
    description: 'How WORKFORCE collects, uses and protects personal data.',
    sections: [
      { h: 'Draft notice', p: LEGAL_NOTE },
      { h: 'What we collect', list: ['Account details: name, mobile number, email, role', 'Work profile: skills, experience, wage expectations, location, availability', 'Activity: offers, bookings, ratings, support tickets, call records for phone access'] },
      { h: 'How we protect it', list: ['Passwords are hashed; OTPs and PINs are never shown or logged', 'Identity documents are visible only to verification staff', 'Phone numbers are masked in call logs', 'Sensitive admin actions are written to an audit log'] },
      { h: 'Your choices', p: 'You can change notification and call-alert consent in Account settings and request account deletion at any time.' },
    ],
  },
  cookies: {
    title: 'Cookie Policy', kicker: 'Legal',
    description: 'Cookies used by WORKFORCE.',
    sections: [
      { h: 'Draft notice', p: LEGAL_NOTE },
      { h: 'Essential cookies only', p: 'WORKFORCE uses one essential, HttpOnly session cookie (wf_refresh) to keep you logged in securely, plus local storage for your language preference. No advertising cookies are used.' },
    ],
  },
  accessibility: {
    title: 'Accessibility Statement', kicker: 'For everyone',
    description: 'WORKFORCE accessibility commitments.',
    sections: [
      { h: 'Our commitment', list: ['Large touch targets for worker-facing actions', 'Telugu, Hindi and English interface', 'Voice and phone-call access for people who cannot use apps', 'Keyboard navigation, labelled controls and readable contrast', 'Dark mode for low-light use'] },
      { h: 'Feedback', p: 'If something is hard to use, please tell us through the Help Centre.' },
    ],
  },
};

export const ContentPage: React.FC<{ slug?: string }> = ({ slug: forced }) => {
  const params = useParams();
  const slug = forced || params.slug || 'about';
  const page = PAGES[slug];
  useSeo({ title: page?.title || 'Not found', description: page?.description, noindex: !page });
  if (!page) return <div className="p-10 text-center text-slate-500">Page not found. <Link className="text-brand-blue" to="/">Go home</Link></div>;

  return (
    <div className="bg-white dark:bg-navy-950 flex-1">
      <section className="bg-navy-800 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">{page.kicker}</p>
          <h1 className="text-3xl sm:text-5xl font-black mt-2 tracking-tight">{page.title}</h1>
          <p className="mt-4 text-slate-300 max-w-2xl">{page.description}</p>
        </div>
      </section>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid gap-6">
        {page.sections.map((s) => (
          <section key={s.h} className="rounded-2xl border border-slate-200 dark:border-navy-700 p-6 dark:bg-navy-900">
            <h2 className="text-xl font-bold text-navy-900 dark:text-white">{s.h}</h2>
            {s.p && <p className="mt-2 text-slate-600 dark:text-slate-300 leading-relaxed">{s.p}</p>}
            {s.list && (
              <ul className="mt-3 grid gap-2">
                {s.list.map((li) => (
                  <li key={li} className="flex gap-2 text-slate-700 dark:text-slate-300"><CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />{li}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {page.cta && (
          <div className="flex flex-wrap gap-3">
            {page.cta.map((c, i) => (
              <Link key={c.to} to={c.to} className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl font-bold min-h-[48px] ${i === 0 ? 'bg-brand-blue text-white' : 'border-2 border-navy-800 text-navy-800 dark:border-white dark:text-white'}`}>
                {c.label} <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
