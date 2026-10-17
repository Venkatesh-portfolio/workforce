import React, { useState } from 'react';
import { Briefcase, Clock, Search } from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import {
  CategoryChip,
  EmptyState,
  ErrorState,
  JobCard,
  LoadingState,
  LocationHeader,
  QuickActionCard,
  SearchBar,
  SectionHeader,
  StatusBadge,
} from '../components/ui/Marketplace';
import { TrustBadge } from '../components/TrustBadge';

interface WorkerHomeProps {
  name: string;
  email: string;
  photoUrl?: string;
  locationName?: string;
  availability: string;
  jobs: any[];
  offers: any[];
  activeBooking?: any;
  notifications: any[];
  skills: any[];
  trustProfile: any;
  loading: boolean;
  errors: Record<string, string>;
  availabilityError: string | null;
  onRetry: () => void;
  onAvailabilityChange: (status: string) => Promise<void>;
  onNavigate: (path: string) => void;
}

const formatWorkDate = (date: string) => {
  const value = new Date(`${date}T12:00:00`);
  return Number.isNaN(value.getTime())
    ? date
    : value.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

const formatDuration = (start?: string, end?: string) => {
  if (!start || !end) return undefined;
  const [startHour, startMinute] = start.split(':').map(Number);
  const [endHour, endMinute] = end.split(':').map(Number);
  const minutes = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
  if (!Number.isFinite(minutes) || minutes <= 0) return undefined;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours ? `${hours} hr${hours === 1 ? '' : 's'}` : ''}${hours && remainder ? ' ' : ''}${remainder ? `${remainder} min` : ''}`;
};

export const WorkerHome: React.FC<WorkerHomeProps> = ({
  name,
  email,
  photoUrl,
  locationName,
  availability,
  jobs,
  offers,
  activeBooking,
  notifications,
  skills,
  trustProfile,
  loading,
  errors,
  availabilityError,
  onRetry,
  onAvailabilityChange,
  onNavigate,
}) => {
  const [searchValue, setSearchValue] = useState('');
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const recommendedJobs = jobs.slice(0, 4);
  const nearbyJobs = locationName
    ? jobs.filter((job) => String(job.location_name || '').toLowerCase() === locationName.toLowerCase()).slice(0, 3)
    : [];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const nextAvailability = availability === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';

  const goToDiscover = (query?: string, category?: string) => {
    const params = new URLSearchParams();
    if (query?.trim()) params.set('q', query.trim());
    if (category) params.set('category', category);
    onNavigate(`/worker/discover${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const updateAvailability = async () => {
    setAvailabilitySaving(true);
    try {
      await onAvailabilityChange(nextAvailability);
    } finally {
      setAvailabilitySaving(false);
    }
  };

  const formatTime = (time?: string) => time ? time.slice(0, 5) : '';

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-5 sm:px-6 lg:px-8 lg:pt-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <LocationHeader location={locationName} onClick={() => onNavigate('/worker/profile')} />
        <Avatar src={photoUrl} name={name || email} size="md" className="border border-white shadow-sm" />
      </div>

      <section className="mb-5">
        <p className="text-sm font-medium text-slate-600">{greeting},</p>
        <h1 className="mt-0.5 text-2xl font-bold text-navy-900">{name}</h1>
      </section>

      <section className="mb-5 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className={`h-3 w-3 rounded-full ${availability === 'AVAILABLE' ? 'bg-emerald-500' : availability === 'WORKING' ? 'bg-blue-500' : 'bg-slate-400'}`} />
            <div>
              <p className="text-sm font-bold text-navy-900">
                {availability === 'AVAILABLE' ? 'Available for work' : availability === 'WORKING' ? 'Currently working' : ['UNAVAILABLE', 'OFFLINE'].includes(availability) ? 'Not available' : 'Availability not set'}
              </p>
              <p className="text-xs text-slate-600">Your availability is visible to employers</p>
            </div>
          </div>
          {availability !== 'WORKING' && (
            <button
              type="button"
              onClick={updateAvailability}
              disabled={availabilitySaving}
              className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-navy-900 transition hover:border-brand-blue hover:text-brand-blue disabled:opacity-50"
            >
              {availabilitySaving ? 'Updating...' : availability === 'AVAILABLE' ? 'Set unavailable' : 'Set available'}
            </button>
          )}
        </div>
      </section>
      {availabilityError && <div className="mb-5"><ErrorState message={availabilityError} /></div>}

      <section className="mb-7 rounded-xl border border-blue-100 bg-blue-50/70 p-4 sm:p-6">
        <h2 className="text-lg font-bold text-navy-900 sm:text-xl">Find work near you</h2>
        <p className="mt-1 text-sm text-slate-600">Search current openings by job, skill, or location.</p>
        <div className="mt-4">
          <SearchBar
            value={searchValue}
            onChange={setSearchValue}
            placeholder="Search jobs, skills or locations"
            onSubmit={(event) => {
              event.preventDefault();
              goToDiscover(searchValue);
            }}
          />
        </div>
      </section>

      <section className="mb-7">
        <SectionHeader title="Quick actions" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <QuickActionCard title="Find Jobs" description="Browse matched openings" to="/worker/discover" icon={<Search size={19} />} />
          <QuickActionCard title="My Offers" description={errors.offers ? 'Offers currently unavailable' : loading ? 'Checking offers...' : `${offers.length} pending offer${offers.length === 1 ? '' : 's'}`} to="/worker/activity?tab=offers" icon={<Briefcase size={19} />} />
          <QuickActionCard title="Active Work" description="Bookings and work status" to="/worker/activity" icon={<Clock size={19} />} />
        </div>
      </section>

      <section className="mb-7">
        <SectionHeader title="Explore skills" description="Choose a skill to filter available jobs." />
        {errors.skills ? <ErrorState message={errors.skills} onRetry={onRetry} /> : skills.length ? (
          <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Job skill categories">
            {skills.slice(0, 12).map((skill) => (
              <CategoryChip key={skill.id} onClick={() => goToDiscover(undefined, skill.name)}>{skill.name}</CategoryChip>
            ))}
          </div>
        ) : loading ? <LoadingState label="Loading skills..." /> : (
          <EmptyState title="No skill categories available." description="Try again shortly to browse current skills." />
        )}
      </section>

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-8">
        <div className="min-w-0 space-y-7">
          <section>
            <SectionHeader
              title="Recommended for you"
              description="Open jobs ranked using your skills, location, availability, and preferences."
              action={<button type="button" onClick={onRetry} className="inline-flex min-h-10 items-center rounded-md px-2 text-sm font-semibold text-brand-blue hover:bg-blue-50">Refresh</button>}
            />
            {errors.jobs ? <ErrorState message={errors.jobs} onRetry={onRetry} /> : loading && jobs.length === 0 ? <LoadingState label="Finding recommended work..." /> : recommendedJobs.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {recommendedJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    title={job.title}
                    category={job.category}
                    employer={job.employer_name}
                    location={job.location_name}
                    wage={job.wage}
                    wageUnit={String(job.payment_frequency || 'DAILY').toLowerCase()}
                    date={job.date ? formatWorkDate(job.date) : undefined}
                    schedule={[[formatTime(job.start_time), formatTime(job.end_time)].filter(Boolean).join(' – '), formatDuration(job.start_time, job.end_time)].filter(Boolean).join(' · ') || undefined}
                    status={job.status}
                    matchScore={job.match_score}
                    to={`/worker/jobs/${job.id}`}
                  />
                ))}
              </div>
            ) : (
              <EmptyState title="No recommended work available yet." description="Update your skills or widen your search to see more openings." />
            )}
            {recommendedJobs.length > 0 && <button type="button" onClick={() => onNavigate('/worker/discover')} className="mt-3 min-h-10 text-sm font-semibold text-brand-blue hover:underline">See all jobs</button>}
          </section>

          <section>
            <SectionHeader title="Work near you" description={locationName ? `Openings in ${locationName}.` : 'Set a preferred location to see nearby openings.'} />
            {errors.jobs ? <ErrorState message={errors.jobs} onRetry={onRetry} /> : loading && jobs.length === 0 ? <LoadingState label="Checking nearby work..." /> : nearbyJobs.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {nearbyJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    title={job.title}
                    category={job.category}
                    employer={job.employer_name}
                    location={job.location_name}
                    wage={job.wage}
                    wageUnit={String(job.payment_frequency || 'DAILY').toLowerCase()}
                    date={job.date ? formatWorkDate(job.date) : undefined}
                    schedule={[[formatTime(job.start_time), formatTime(job.end_time)].filter(Boolean).join(' – '), formatDuration(job.start_time, job.end_time)].filter(Boolean).join(' · ') || undefined}
                    status={job.status}
                    matchScore={job.match_score}
                    to={`/worker/jobs/${job.id}`}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title={locationName ? 'No work found nearby yet.' : 'Choose your work location.'}
                description={locationName ? 'Expand your search to browse open jobs in other locations.' : 'Add a preferred location to your worker profile to find nearby work.'}
              />
            )}
            <button type="button" onClick={() => locationName ? onNavigate('/worker/discover') : onNavigate('/worker/profile')} className="mt-3 min-h-10 rounded-md px-2 text-sm font-semibold text-brand-blue hover:bg-blue-50">
              {locationName ? 'Expand search' : 'Set location'}
            </button>
          </section>
        </div>

        <aside className="space-y-4 lg:pt-1">
          {activeBooking && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <SectionHeader title="Active work" />
              <h3 className="font-semibold text-navy-900">{activeBooking.job_title}</h3>
              <p className="mt-1 text-sm text-slate-600">{activeBooking.location_name || 'Location not specified'}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={activeBooking.status === 'ACTIVE' ? 'IN PROGRESS' : activeBooking.status} />
                <span className="text-xs text-slate-600">{activeBooking.date ? formatWorkDate(activeBooking.date) : ''}{activeBooking.start_time ? ` · ${formatTime(activeBooking.start_time)}` : ''}</span>
              </div>
              <button type="button" onClick={() => onNavigate('/worker/activity')} className="mt-3 min-h-10 text-sm font-semibold text-brand-blue hover:underline">View activity</button>
            </section>
          )}
          {errors.bookings && <ErrorState message={errors.bookings} onRetry={onRetry} />}

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <SectionHeader title="Offers" />
            {errors.offers ? <ErrorState message={errors.offers} onRetry={onRetry} /> : offers.length ? (
              <>
                <p className="text-sm text-slate-700">You have <strong>{offers.length} pending offer{offers.length === 1 ? '' : 's'}</strong>.</p>
                <button type="button" onClick={() => onNavigate('/worker/activity?tab=offers')} className="mt-2 min-h-10 text-sm font-semibold text-brand-blue hover:underline">View offers</button>
              </>
            ) : loading ? <LoadingState label="Checking offers..." /> : <p className="text-sm text-slate-600">No pending offers.</p>}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <SectionHeader title="Important activity" />
            {errors.notifications ? <ErrorState message={errors.notifications} onRetry={onRetry} /> : notifications.length ? (
              <>
                <p className="line-clamp-3 text-sm text-slate-700">{notifications[0].message}</p>
                {notifications.length > 1 && <p className="mt-1 text-xs text-slate-500">{notifications.length} unread notifications</p>}
                <p className="mt-2 text-xs text-slate-500">Open the notification bell above to review updates.</p>
              </>
            ) : loading ? <LoadingState label="Checking notifications..." /> : <p className="text-sm text-slate-600">You are all caught up.</p>}
          </section>

          {errors.trust ? <ErrorState message={errors.trust} onRetry={onRetry} /> : trustProfile && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <SectionHeader title="Your trust profile" />
              <TrustBadge
                verificationStatus={trustProfile.verification_status}
                phoneBadge={trustProfile.phone_verification_badge}
                completedJobs={trustProfile.completed_jobs_count}
                averageRating={trustProfile.average_rating}
                totalRatings={trustProfile.total_ratings_count}
              />
              <button type="button" onClick={() => onNavigate('/worker/profile?tab=trust')} className="mt-2 min-h-10 text-sm font-semibold text-brand-blue hover:underline">View profile</button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
};