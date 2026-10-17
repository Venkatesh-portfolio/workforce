import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { RatingModal } from '../components/RatingModal';
import { TrustBadge } from '../components/TrustBadge';
import { ErrorState, LoadingState, PageHeader, RatingDisplay, StatusBadge } from '../components/ui/Marketplace';
import { useAuth } from '../context/AuthContext';

interface JobDetails {
  id: string;
  employer_id: string;
  employer_name?: string;
  title: string;
  category: string;
  description?: string;
  location_name?: string;
  workers_needed: number;
  workers_confirmed: number;
  date: string;
  start_time: string;
  end_time: string;
  wage: number | string;
  payment_frequency: string;
  min_experience: number;
  status: string;
  required_skills?: Array<{ id: string; name: string }>;
}

export const JobDetailsPage: React.FC<{ employerView?: boolean }> = ({ employerView = false }) => {
  const { id } = useParams();
  const { user } = useAuth();
  const [job, setJob] = useState<JobDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadJob = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setJob(await api.getJobById(id));
    } catch (err: any) {
      setError(err.message || 'Could not load this job.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJob();
  }, [id]);

  const handleCancel = async () => {
    if (!id) return;
    setSaving(true);
    setActionError(null);
    try {
      await api.cancelJob(id);
      setJob((current) => current ? { ...current, status: 'CANCELLED' } : current);
    } catch (err: any) {
      setActionError(err.message || 'Could not cancel this job.');
    } finally {
      setSaving(false);
    }
  };

  const isOwner = employerView && job?.employer_id === user?.id;
  const backTo = employerView ? '/employer/activity?tab=manage-jobs' : '/worker/discover';

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title={job?.title || 'Job details'} description={job?.category} backTo={backTo} />
      {loading && <LoadingState label="Loading job details..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadJob} />}
      {!loading && !error && job && (
        <article className="space-y-5">
          {employerView && !isOwner && <ErrorState message="This job is not part of your employer account." />}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-brand-blue">{job.category}</p>
                <h2 className="mt-1 text-xl font-bold text-navy-900">{job.title}</h2>
                <p className="mt-1 text-sm text-slate-600">Posted by {job.employer_name || 'Employer'}</p>
              </div>
              <StatusBadge status={job.status} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div><dt className="text-xs text-slate-500">Pay</dt><dd className="mt-1 font-semibold text-slate-900">₹{job.wage} / {job.payment_frequency.toLowerCase()}</dd></div>
              <div><dt className="text-xs text-slate-500">Location</dt><dd className="mt-1 font-semibold text-slate-900">{job.location_name || 'Not specified'}</dd></div>
              <div><dt className="text-xs text-slate-500">Work date</dt><dd className="mt-1 font-semibold text-slate-900">{new Date(`${job.date}T00:00:00`).toLocaleDateString()}</dd></div>
              <div><dt className="text-xs text-slate-500">Hours</dt><dd className="mt-1 font-semibold text-slate-900">{job.start_time}–{job.end_time}</dd></div>
              <div><dt className="text-xs text-slate-500">Workers</dt><dd className="mt-1 font-semibold text-slate-900">{job.workers_confirmed} of {job.workers_needed} filled</dd></div>
              <div><dt className="text-xs text-slate-500">Experience</dt><dd className="mt-1 font-semibold text-slate-900">{job.min_experience} years minimum</dd></div>
            </dl>
          </section>
          {(job.description || (job.required_skills && job.required_skills.length > 0)) && (
            <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              {job.description && <><h2 className="font-bold text-navy-900">About this work</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{job.description}</p></>}
              {job.required_skills && job.required_skills.length > 0 && <div className="mt-5"><h3 className="text-sm font-semibold text-navy-900">Required skills</h3><ul className="mt-2 flex flex-wrap gap-2">{job.required_skills.map((skill) => <li key={skill.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{skill.name}</li>)}</ul></div>}
            </section>
          )}
          {isOwner && ['OPEN', 'PARTIALLY_FILLED', 'FILLED'].includes(job.status) && (
            <div className="flex flex-wrap items-center gap-3">
              <Link to={`/employer/activity?tab=offers`} className="inline-flex min-h-11 items-center rounded-lg bg-brand-blue px-4 text-sm font-semibold text-white hover:bg-brand-blueHover">Review offers</Link>
              <button type="button" onClick={handleCancel} disabled={saving} className="min-h-11 rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{saving ? 'Cancelling...' : 'Cancel job'}</button>
            </div>
          )}
          {actionError && <ErrorState message={actionError} />}
          {!employerView && <p className="text-sm text-slate-600">Offers and confirmed work appear in <Link className="font-semibold text-brand-blue hover:underline" to="/worker/activity">Activity</Link>.</p>}
        </article>
      )}
    </div>
  );
};

interface WorkerJobChoice {
  id: string;
  title: string;
  status: string;
  workers_needed: number;
  workers_confirmed: number;
}

export const WorkerDetailsPage: React.FC = () => {
  const { id } = useParams();
  const [worker, setWorker] = useState<any>(null);
  const [trust, setTrust] = useState<any>(null);
  const [ratings, setRatings] = useState<any>(null);
  const [jobs, setJobs] = useState<WorkerJobChoice[]>([]);
  const [selectedJob, setSelectedJob] = useState('');
  const [wage, setWage] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const loadWorker = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [workerData, trustData, ratingData, employerJobs] = await Promise.all([
        api.getWorkerProfile(id),
        api.getTrustProfile(id),
        api.getUserRatings(id),
        api.getMyJobs(),
      ]);
      setWorker(workerData);
      setTrust(trustData);
      setRatings(ratingData);
      setJobs(employerJobs.filter((job: WorkerJobChoice) =>
        ['OPEN', 'PARTIALLY_FILLED'].includes(job.status) && job.workers_confirmed < job.workers_needed
      ));
      setWage(String(workerData.preferred_wage ?? ''));
    } catch (err: any) {
      setError(err.message || 'Could not load this worker profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorker();
  }, [id]);

  const handleSendOffer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!id || !selectedJob) return;
    setSending(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await api.sendOffer({ job_id: selectedJob, worker_id: id, wage: Number(wage), message });
      setActionMessage('Offer sent. The worker can respond from their offers.');
      setMessage('');
    } catch (err: any) {
      setActionError(err.message || 'Could not send this offer.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title={worker?.name || 'Worker profile'} description="Worker profile and offer details" backTo="/employer/find-workers" />
      {loading && <LoadingState label="Loading worker profile..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadWorker} />}
      {!loading && !error && worker && (
        <div className="grid gap-5 lg:grid-cols-[1fr_21rem]">
          <section className="space-y-5">
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-xl font-bold text-navy-900">{worker.name}</h2><p className="mt-1 text-sm text-slate-600">{worker.location_name || 'Location not specified'}</p></div>
                <StatusBadge status={worker.availability_status} />
              </div>
              <div className="mt-4"><TrustBadge verificationStatus={trust?.verification_status || worker.verification_status} completedJobs={trust?.completed_jobs_count} averageRating={ratings?.summary?.average_rating} totalRatings={ratings?.summary?.total_ratings} /></div>
              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div><dt className="text-xs text-slate-500">Expected wage</dt><dd className="mt-1 font-semibold text-slate-900">₹{worker.preferred_wage} / day</dd></div>
                <div><dt className="text-xs text-slate-500">Experience</dt><dd className="mt-1 font-semibold text-slate-900">{worker.experience_years} years</dd></div>
                <div><dt className="text-xs text-slate-500">Rating</dt><dd className="mt-1"><RatingDisplay rating={ratings?.summary?.average_rating} count={ratings?.summary?.total_ratings} /></dd></div>
              </dl>
              {Array.isArray(worker.skills) && worker.skills.length > 0 && <div className="mt-5"><h3 className="text-sm font-semibold text-navy-900">Skills</h3><ul className="mt-2 flex flex-wrap gap-2">{worker.skills.map((skill: any) => <li key={skill.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{skill.name}</li>)}</ul></div>}
              {worker.phone && <a href={`tel:${worker.phone}`} className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-navy-900 hover:bg-slate-50">Call {worker.phone}</a>}
            </div>
            {ratings?.ratings?.length > 0 && <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold text-navy-900">Recent ratings</h2><ul className="mt-3 divide-y divide-slate-100">{ratings.ratings.slice(0, 5).map((rating: any) => <li key={rating.id} className="py-3"><div className="flex items-center justify-between gap-3"><span className="text-sm font-medium text-slate-800">{rating.rater_name}</span><RatingDisplay rating={rating.score} /></div>{rating.feedback && <p className="mt-1 text-sm text-slate-600">{rating.feedback}</p>}</li>)}</ul></section>}
          </section>
          <aside className="h-fit rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-bold text-navy-900">Send an offer</h2>
            {jobs.length === 0 ? <p className="mt-2 text-sm text-slate-600">No open jobs with available positions. Post a job before sending an offer.</p> : (
              <form onSubmit={handleSendOffer} className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-700">Open job<select required value={selectedJob} onChange={(event) => setSelectedJob(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"><option value="">Choose a job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}</select></label>
                <label className="block text-xs font-semibold text-slate-700">Daily wage (₹)<input required min="0" type="number" value={wage} onChange={(event) => setWage(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
                <label className="block text-xs font-semibold text-slate-700">Message<textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm" /></label>
                {actionError && <ErrorState message={actionError} />}
                {actionMessage && <p role="status" className="text-sm text-emerald-800">{actionMessage}</p>}
                <button type="submit" disabled={sending || !selectedJob} className="min-h-11 w-full rounded-lg bg-brand-blue px-4 text-sm font-semibold text-white hover:bg-brand-blueHover disabled:opacity-50">{sending ? 'Sending...' : 'Send offer'}</button>
              </form>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};

export const EmployerProfilePage: React.FC = () => {
  const { user, profile, refreshUser } = useAuth();
  const [locations, setLocations] = useState<any[]>([]);
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [locationId, setLocationId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setBusinessName(profile?.business_name || '');
    setContactName(profile?.contact_name || '');
    setCategory(profile?.category || '');
    setDescription(profile?.description || '');
    setLocationId(profile?.location_id || '');
    api.getLocations().then(setLocations).catch((err: any) => setError(err.message || 'Could not load locations.'));
  }, [profile]);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await api.updateEmployerProfile({
        business_name: businessName,
        contact_name: contactName,
        category,
        description,
        location_id: locationId || null,
      });
      await refreshUser();
      setSuccess('Business profile updated.');
    } catch (err: any) {
      setError(err.message || 'Could not update the business profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Business profile" description={user?.email} />
      <form onSubmit={handleSave} className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <label className="block text-sm font-semibold text-slate-700">Business name<input required value={businessName} onChange={(event) => setBusinessName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal" /></label>
        <label className="block text-sm font-semibold text-slate-700">Contact person<input required value={contactName} onChange={(event) => setContactName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal" /></label>
        <label className="block text-sm font-semibold text-slate-700">Category<input required value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal" /></label>
        <label className="block text-sm font-semibold text-slate-700">Location<select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal"><option value="">Choose a location</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
        <label className="block text-sm font-semibold text-slate-700">Business description<textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
        {error && <ErrorState message={error} />}
        {success && <p role="status" className="text-sm text-emerald-800">{success}</p>}
        <button type="submit" disabled={loading} className="min-h-11 rounded-lg bg-brand-blue px-5 text-sm font-semibold text-white hover:bg-brand-blueHover disabled:opacity-50">{loading ? 'Saving...' : 'Save profile'}</button>
      </form>
    </div>
  );
};