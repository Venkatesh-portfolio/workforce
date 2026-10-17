import React from 'react';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';

export function PageHeader({
  title,
  description,
  backTo,
  eyebrow,
}: {
  title: string;
  description?: string;
  backTo?: string;
  eyebrow?: string;
}) {
  return (
    <header className="mb-6">
      {backTo && (
        <Link to={backTo} className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-blue hover:text-navy-800">
          <span aria-hidden="true" className="mr-2">←</span> Back
        </Link>
      )}
      {eyebrow && <p className="mb-1 text-xs font-bold uppercase text-slate-500">{eyebrow}</p>}
      <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
      {description && <p className="mt-1 max-w-2xl text-sm text-slate-600">{description}</p>}
    </header>
  );
}

export function LocationHeader({ location, onClick }: { location?: string | null; onClick?: () => void }) {
  const content = (
    <>
      <MapPin size={17} aria-hidden="true" />
      <span className="min-w-0 text-left">
        <span className="block text-[11px] text-slate-500">Your location</span>
        <span className="block truncate text-sm font-semibold text-navy-900">{location || 'Set your location'}</span>
      </span>
      <ArrowRight size={15} className="ml-auto rotate-45" aria-hidden="true" />
    </>
  );

  return onClick ? (
    <button type="button" onClick={onClick} className="flex min-h-12 w-full items-center gap-2 text-brand-blue">
      {content}
    </button>
  ) : (
    <div className="flex min-h-12 items-center gap-2 text-brand-blue">{content}</div>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder,
  onSubmit,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} role="search" className="flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 shadow-sm focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/20">
      <Search size={18} className="shrink-0 text-slate-500" aria-hidden="true" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 border-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500"
      />
      <button type="submit" className="sr-only">Search</button>
    </form>
  );
}

export function QuickActionCard({
  title,
  description,
  to,
  icon,
}: {
  title: string;
  description?: string;
  to: string;
  icon: React.ReactNode;
}) {
  return (
    <Link to={to} className="group flex min-h-24 items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-blue/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand-blue">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-navy-900">{title}</span>
        {description && <span className="mt-0.5 block text-xs text-slate-600">{description}</span>}
      </span>
      <ArrowRight size={17} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-blue" aria-hidden="true" />
    </Link>
  );
}

export function CategoryChip({
  children,
  selected = false,
  onClick,
}: {
  children: React.ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  const className = `inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium transition ${selected ? 'border-brand-blue bg-blue-50 text-navy-900' : 'border-slate-300 bg-white text-slate-700 hover:border-brand-blue'}`;
  return onClick ? (
    <button type="button" aria-pressed={selected} onClick={onClick} className={className}>{children}</button>
  ) : (
    <span className={className}>{children}</span>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-navy-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const variant = /completed|verified|available|accepted/i.test(status)
    ? 'success'
    : /pending|confirmed|active|working|partially/i.test(status)
      ? 'warning'
      : /cancelled|rejected|expired|unavailable|offline/i.test(status)
        ? 'error'
        : 'neutral';
  return <Badge variant={variant}>{status.replace(/_/g, ' ')}</Badge>;
}

export function RatingDisplay({ rating, count }: { rating?: number | null; count?: number | null }) {
  if (!rating || rating <= 0) return <span className="text-xs text-slate-500">No ratings yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-navy-900" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      <span className="text-amber-600" aria-hidden="true">★</span>{rating.toFixed(1)}{count != null && <span className="font-normal text-slate-500">({count})</span>}
    </span>
  );
}

export function JobCard({
  title,
  category,
  location,
  wage,
  wageUnit,
  date,
  schedule,
  employer,
  matchScore,
  status,
  to,
}: {
  title: string;
  category: string;
  location?: string | null;
  wage: string | number;
  wageUnit?: string;
  date?: string;
  schedule?: string;
  employer?: string;
  matchScore?: number;
  status?: string;
  to: string;
}) {
  return (
    <Link to={to} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue">
      <Card hover className="h-full">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-brand-blue">{category}</p>
            <h3 className="mt-1 truncate font-bold text-navy-900">{title}</h3>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {matchScore != null && <span className="rounded-full bg-blue-50 px-2 py-1 text-[11px] font-bold text-brand-blue">{matchScore}% match</span>}
            {status && <StatusBadge status={status} />}
          </div>
        </div>
        {employer && <p className="mt-2 truncate text-sm text-slate-600">{employer}</p>}
        <p className="mt-3 text-sm font-semibold text-slate-900">₹{wage}{wageUnit ? ` / ${wageUnit}` : ''}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {location && <span>{location}</span>}
          {date && <span>{date}</span>}
          {schedule && <span>{schedule}</span>}
        </div>
        <span className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-brand-blue">View job <ArrowRight size={15} className="ml-1" aria-hidden="true" /></span>
      </Card>
    </Link>
  );
}

export function WorkerCard({
  name,
  photoUrl,
  location,
  skills,
  wage,
  experience,
  rating,
  ratingCount,
  status,
  to,
}: {
  name: string;
  photoUrl?: string | null;
  location?: string | null;
  skills: string[];
  wage?: number | string | null;
  experience?: number | null;
  rating?: number | null;
  ratingCount?: number | null;
  status?: string;
  to: string;
}) {
  return (
    <Link to={to} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue">
      <Card hover className="h-full">
        <div className="flex items-center gap-3">
          <Avatar src={photoUrl || undefined} name={name} size="lg" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-bold text-navy-900">{name}</h3>
            {location && <p className="mt-0.5 truncate text-xs text-slate-600">{location}</p>}
          </div>
          {status && <StatusBadge status={status} />}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
          {wage != null && <span className="font-semibold text-slate-900">₹{wage}/day</span>}
          {experience != null && <span>{experience} yrs experience</span>}
          <RatingDisplay rating={rating} count={ratingCount} />
        </div>
        {skills.length > 0 && <p className="mt-3 line-clamp-2 text-xs text-slate-600">{skills.join(' · ')}</p>}
      </Card>
    </Link>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
      <h2 className="font-semibold text-navy-900">{title}</h2>
      {description && <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{description}</p>}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-600">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-blue border-t-transparent" />{label}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <p>{message}</p>
      {onRetry && <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3">{children}</div>;
}