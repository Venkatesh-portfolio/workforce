import {
  AlertCircle,
  Award,
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Edit3,
  FileText,
  MapPin,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { RatingModal } from '../components/RatingModal';
import { TrustBadge } from '../components/TrustBadge';
import { SpeakButton } from '../components/ui/SpeakButton';
import { VoiceAssistantModal } from '../components/voice/VoiceAssistantModal';
import { WorkAgreementModal } from '../components/agreements/WorkAgreementModal';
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
import { Avatar } from '../components/ui/Avatar';
import { useAuth } from '../context/AuthContext';
import { WorkerHome } from './WorkerHome';

export const WorkerDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { user, profile, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const pathTab = location.pathname === '/worker'
    ? 'home'
    : location.pathname === '/worker/activity'
      ? 'active'
      : location.pathname === '/worker/profile'
        ? 'profile'
        : 'find-work';
  const activeTab = searchParams.get('tab') || pathTab;

  const changeTab = (tab: string) => {
    if (tab === 'home') {
      navigate('/worker');
    } else if (tab === 'find-work') {
      navigate('/worker/discover');
    } else if (['profile', 'trust'].includes(tab)) {
      navigate(`/worker/profile${tab === 'profile' ? '' : `?tab=${tab}`}`);
    } else {
      navigate(`/worker/activity${tab === 'active' ? '' : `?tab=${tab}`}`);
    }
  };

  // Data states
  const [jobs, setJobs] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [trustProfile, setTrustProfile] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [skills, setSkills] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [dataErrors, setDataErrors] = useState<Record<string, string>>({});

  // UI / Action states
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Profile Edit State
  const [editName, setEditName] = useState('');
  const [editWage, setEditWage] = useState('600');
  const [editExp, setEditExp] = useState('2');
  const [editLocationId, setEditLocationId] = useState('');
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [discoverSearch, setDiscoverSearch] = useState(searchParams.get('q') || '');

  // Rating Modal state
  const [ratingTarget, setRatingTarget] = useState<{
    bookingId: string;
    rateeId: string;
    rateeName: string;
  } | null>(null);

  // Platform Upgrades Modal States
  const [isVoiceAssistantOpen, setIsVoiceAssistantOpen] = useState(false);
  const [agreementBookingId, setAgreementBookingId] = useState<string | null>(null);

  // Telephone Voice Settings state
  const [voiceSettings, setVoiceSettings] = useState<any>(null);
  const [voiceSaving, setVoiceSaving] = useState(false);
  const [callHistory, setCallHistory] = useState<any[]>([]);

  const loadAllData = async () => {
    if (!user) return;
    setLoading(true);
    setActionError(null);
    try {
      const results = await Promise.allSettled([
        api.getWorkerMatches(),
        api.getWorkerOffers(),
        api.getWorkerBookings(),
        api.getPayments(),
        api.getTrustProfile(),
        api.getNotifications(),
        api.getSkills(),
        api.getLocations(),
      ]);
      const keys = ['jobs', 'offers', 'bookings', 'payments', 'trust', 'notifications', 'skills', 'locations'];
      const errors: Record<string, string> = {};
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          errors[keys[index]] = result.reason?.message || `Could not load ${keys[index]}.`;
        }
      });
      setDataErrors(errors);

      const [
        matchedJobsRes,
        offersRes,
        bookingsRes,
        paymentsRes,
        trustRes,
        notifRes,
        skillsRes,
        locationsRes,
      ] = results.map((result) => result.status === 'fulfilled' ? result.value : undefined);

      if (matchedJobsRes) setJobs(matchedJobsRes);
      if (offersRes) setOffers(offersRes);
      if (bookingsRes) setBookings(bookingsRes);
      if (paymentsRes) setPayments(paymentsRes);
      if (trustRes) setTrustProfile(trustRes);
      if (notifRes) setNotifications(notifRes);
      if (skillsRes) setSkills(skillsRes);
      if (locationsRes) setLocations(locationsRes);

      if (profile) {
        setEditName(profile.name || '');
        setEditWage(String(profile.preferred_wage || 600));
        setEditExp(String(profile.experience_years || 0));
        setEditLocationId(profile.location_id || '');
        if (profile.skills) {
          setSelectedSkillIds(profile.skills.map((s: any) => s.id));
        }
      }
    } catch (err: any) {
      console.error('Error loading worker data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, [user]);

  useEffect(() => {
    setDiscoverSearch(searchParams.get('q') || '');
  }, [searchParams.get('q')]);

  // Handle Availability Toggle
  const handleAvailabilityChange = async (status: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.updateAvailability(status);
      setActionSuccess(`Availability status updated to ${status}.`);
      await refreshUser();
      loadAllData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to update availability.');
    }
  };

  // Handle Offer Acceptance
  const handleAcceptOffer = async (offerId: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await api.acceptOffer(offerId);
      setActionSuccess('Offer accepted! Booking confirmed.');
      loadAllData();
      await refreshUser();
    } catch (err: any) {
      setActionError(err.message || 'Failed to accept offer.');
    }
  };

  // Handle Offer Rejection
  const handleRejectOffer = async (offerId: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.rejectOffer(offerId);
      setActionSuccess('Offer rejected.');
      loadAllData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to reject offer.');
    }
  };

  // Handle Start Work (Transitions to ACTIVE, worker becomes WORKING)
  const handleStartBooking = async (bookingId: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.startBooking(bookingId);
      setActionSuccess('Work marked as started! Your status is now WORKING.');
      await refreshUser();
      loadAllData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to start booking.');
    }
  };

  // Handle Profile Update
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.updateWorkerProfile({
        name: editName,
        preferred_wage: parseFloat(editWage),
        experience_years: parseInt(editExp, 10),
        location_id: editLocationId || null,
        skill_ids: selectedSkillIds,
      });
      setActionSuccess('Profile updated successfully!');
      await refreshUser();
      loadAllData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to save profile.');
    }
  };

  const toggleSkill = (skillId: string) => {
    if (selectedSkillIds.includes(skillId)) {
      setSelectedSkillIds(selectedSkillIds.filter((id) => id !== skillId));
    } else {
      setSelectedSkillIds([...selectedSkillIds, skillId]);
    }
  };

  useEffect(() => {
    if (activeTab === 'voice') {
      if (!voiceSettings) {
        api.getWorkerVoiceSettings()
          .then((res) => {
            if (res.settings) setVoiceSettings(res.settings);
          })
          .catch(() => {});
      }
      api.getWorkerVoiceHistory()
        .then((res) => {
          if (res.history) setCallHistory(res.history);
        })
        .catch(() => {});
    }
  }, [activeTab]);

  const handleVoiceSettingsSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voiceSettings) return;
    setVoiceSaving(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.updateWorkerVoiceSettings(voiceSettings);
      setActionSuccess('Telephone Voice Access settings updated successfully!');
    } catch (err: any) {
      setActionError(err.message || 'Failed to update voice settings.');
    } finally {
      setVoiceSaving(false);
    }
  };

  const queryText = searchParams.get('q')?.trim().toLowerCase() || '';
  const categoryQuery = searchParams.get('category')?.trim().toLowerCase() || '';
  const filteredJobs = jobs.filter((job) => {
    const haystack = [job.title, job.category, job.description, job.employer_name, job.location_name]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return (!queryText || haystack.includes(queryText)) && (!categoryQuery || haystack.includes(categoryQuery));
  });
  const pendingOffers = offers.filter((offer) => offer.status === 'PENDING');
  const activeBooking = bookings.find((booking) => ['CONFIRMED', 'ACTIVE'].includes(booking.status));

  return activeTab === 'home' ? (
    <WorkerHome
      name={profile?.name || user?.email?.split('@')[0] || 'there'}
      email={user?.email || ''}
      photoUrl={profile?.photo_url}
      locationName={profile?.location_name}
      availability={profile?.availability_status || ''}
      jobs={jobs}
      offers={pendingOffers}
      activeBooking={activeBooking}
      notifications={notifications.filter((notification) => !notification.read)}
      skills={skills}
      trustProfile={trustProfile}
      loading={loading}
      errors={dataErrors}
      availabilityError={actionError}
      onRetry={loadAllData}
      onAvailabilityChange={handleAvailabilityChange}
      onNavigate={navigate}
    />
  ) : (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Worker Header Card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white font-black text-2xl flex items-center justify-center shadow-md">
            {profile?.name ? profile.name.charAt(0).toUpperCase() : 'W'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-navy-900">{profile?.name || user?.email}</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                WORKER
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="flex items-center gap-1 font-medium text-slate-700">
                <MapPin size={13} className="text-brand-blue" />
                {profile?.location_name || 'Location Not Set'}
              </span>
              <span>•</span>
              <span className="font-semibold text-emerald-700">₹{profile?.preferred_wage}/day</span>
              <span>•</span>
              <span>{profile?.experience_years} yrs exp</span>
            </div>
            {trustProfile && (
              <div className="mt-2">
                <TrustBadge
                  verificationStatus={trustProfile.verification_status}
                  phoneBadge={trustProfile.phone_verification_badge}
                  completedJobs={trustProfile.completed_jobs_count}
                  averageRating={trustProfile.average_rating}
                  totalRatings={trustProfile.total_ratings_count}
                />
              </div>
            )}
          </div>
        </div>

        {/* Live Availability Status Switcher */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Availability:
          </span>
          <div className="flex rounded-lg bg-slate-200 p-1 text-xs font-semibold">
            <button
              onClick={() => handleAvailabilityChange('AVAILABLE')}
              className={`px-3 py-1.5 rounded-md transition ${
                profile?.availability_status === 'AVAILABLE'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              AVAILABLE
            </button>
            <button
              onClick={() => handleAvailabilityChange('UNAVAILABLE')}
              className={`px-3 py-1.5 rounded-md transition ${
                profile?.availability_status === 'UNAVAILABLE'
                  ? 'bg-amber-600 text-white shadow'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              UNAVAILABLE
            </button>
            <button
              onClick={() => handleAvailabilityChange('OFFLINE')}
              className={`px-3 py-1.5 rounded-md transition ${
                profile?.availability_status === 'OFFLINE'
                  ? 'bg-slate-700 text-white shadow'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              OFFLINE
            </button>
          </div>
          {profile?.availability_status === 'WORKING' && (
            <span className="px-2.5 py-1 rounded bg-blue-100 text-blue-800 text-xs font-bold animate-pulse border border-blue-300">
              ● Currently Working
            </span>
          )}
          <button
            onClick={() => setIsVoiceAssistantOpen(true)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 min-h-[44px]"
          >
            <Sparkles size={16} className="text-amber-300" />
            Speak to WORKFORCE
          </button>
        </div>
      </div>

      {/* Alerts */}
      {actionSuccess && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess(null)} className="text-xs font-bold">✕</button>
        </div>
      )}

      {actionError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} className="text-red-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-xs font-bold">✕</button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pb-2 mb-6 text-sm font-semibold">
        {[
          { id: 'find-work', label: t('find_work'), count: jobs.length },
          { id: 'offers', label: t('job_offers'), count: offers.filter(o => o.status === 'PENDING').length },
          { id: 'active', label: t('active_jobs'), count: bookings.filter(b => ['CONFIRMED', 'ACTIVE'].includes(b.status)).length },
          { id: 'payments', label: t('payments'), count: payments.length },
          { id: 'history', label: t('work_history') },
          { id: 'profile', label: t('profile') },
          { id: 'voice', label: 'Voice Access' },
          { id: 'trust', label: t('trust') },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => changeTab(tab.id)}
            className={`px-4 py-2.5 rounded-xl whitespace-nowrap transition flex items-center gap-2 min-h-[44px] ${
              activeTab === tab.id
                ? 'bg-navy-800 text-white shadow-sm'
                : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count != null && tab.count > 0 && (
              <span className={`px-2 py-0.2 rounded-full text-xs font-bold ${
                activeTab === tab.id ? 'bg-brand-blue text-white' : 'bg-slate-200 text-slate-800'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: FIND WORK */}
      {activeTab === 'find-work' && (
        <div className="space-y-4">
          <div className="space-y-3">
            <SearchBar
              value={discoverSearch}
              onChange={setDiscoverSearch}
              placeholder="Search jobs, skills or locations"
              onSubmit={(event) => {
                event.preventDefault();
                navigate(`/worker/discover${discoverSearch.trim() ? `?q=${encodeURIComponent(discoverSearch.trim())}` : ''}`);
              }}
            />
            {skills.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Filter jobs by skill">
                {skills.slice(0, 12).map((skill) => (
                  <CategoryChip
                    key={skill.id}
                    selected={categoryQuery === String(skill.name).toLowerCase()}
                    onClick={() => navigate(`/worker/discover?category=${encodeURIComponent(skill.name)}`)}
                  >
                    {skill.name}
                  </CategoryChip>
                ))}
                {categoryQuery && <CategoryChip onClick={() => navigate('/worker/discover')}>Clear filter</CategoryChip>}
              </div>
            )}
          </div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-900">
              Recommended Jobs (Sorted by Live Match Score)
            </h2>
            <button
              onClick={loadAllData}
              className="p-2 text-slate-500 hover:text-brand-blue rounded-lg border border-slate-200 text-xs flex items-center gap-1.5 min-h-[44px]"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>

          {dataErrors.jobs ? (
            <ErrorState message={dataErrors.jobs} onRetry={loadAllData} />
          ) : loading && jobs.length === 0 ? (
            <LoadingState label="Finding recommended jobs..." />
          ) : filteredJobs.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <Briefcase size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">{queryText || categoryQuery ? 'No jobs match these filters.' : 'No open jobs available right now.'}</p>
              <p className="text-xs text-slate-400 mt-1">Check back soon or update your skills and preferred location.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredJobs.map((job) => (
                <div
                  key={job.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-brand-blue px-2 py-0.5 bg-blue-50 rounded border border-blue-200">
                          {job.category}
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <h3 className="text-base font-bold text-navy-900">{job.title}</h3>
                          <SpeakButton
                            text={`Job: ${job.title}. Employer: ${job.employer_name}. Location: ${job.location_name}. Wage: ${job.wage} rupees per day. Date: ${job.date}. Match: ${job.match_score} percent.`}
                            size="sm"
                            label="Listen"
                          />
                        </div>
                        <p className="text-xs text-slate-500 font-medium">{job.employer_name}</p>
                      </div>

                      {/* Calculated Match Score Badge */}
                      <div className="text-right">
                        <div className={`px-2.5 py-1 rounded-xl text-xs font-black tracking-tight ${
                          job.match_score >= 80
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : job.match_score >= 50
                            ? 'bg-blue-100 text-blue-800 border border-blue-300'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}>
                          {job.match_score}% Match
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-3">
                      {job.description || 'No detailed description provided.'}
                    </p>

                    {/* Breakdown Reasons */}
                    {job.match_details && (
                      <div className="p-2.5 rounded-xl bg-slate-50 text-[11px] text-slate-600 mb-3 grid grid-cols-2 gap-1 border border-slate-100">
                        <div><strong>Skills:</strong> {job.match_details.match_reasons?.skills}</div>
                        <div><strong>Location:</strong> {job.match_details.match_reasons?.location}</div>
                        <div><strong>Availability:</strong> {job.match_details.match_reasons?.availability}</div>
                        <div><strong>Wage:</strong> {job.match_details.match_reasons?.wage}</div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 font-medium">
                      <span className="flex items-center gap-1">
                        <MapPin size={13} className="text-slate-400" />
                        {job.location_name}
                      </span>
                      <span className="flex items-center gap-1 font-bold text-emerald-700">
                        <Coins size={13} className="text-emerald-500" />
                        ₹{job.wage}/{job.payment_frequency.toLowerCase()}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar size={13} className="text-slate-400" />
                        {new Date(job.date).toLocaleDateString()} ({job.start_time.slice(0, 5)} - {job.end_time.slice(0, 5)})
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500 font-medium">
                      Capacity: {job.workers_confirmed} / {job.workers_needed} workers
                    </span>
                    <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-100 text-slate-700">
                      Status: {job.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(`/worker/jobs/${job.id}`)}
                      className="min-h-10 rounded-md px-2 text-xs font-semibold text-brand-blue hover:bg-blue-50"
                    >
                      Job details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: JOB OFFERS */}
      {activeTab === 'offers' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Incoming Job Offers</h2>
          {offers.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <FileText size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No job offers received yet.</p>
              <p className="text-xs text-slate-400 mt-1">Employers will send offers when your skills match their jobs.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className={`bg-white rounded-2xl p-5 border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    offer.status === 'PENDING'
                      ? 'border-brand-blue/40 ring-1 ring-brand-blue/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-brand-blue uppercase">{offer.job_title}</span>
                      <SpeakButton
                        text={`Offer for ${offer.job_title} from ${offer.employer_name}. Wage is ${offer.wage} rupees per day on date ${offer.date}. Message: ${offer.message || 'No additional message.'}`}
                        size="sm"
                        label="Listen"
                      />
                      <span className={`px-2 py-0.2 rounded-full text-[10px] font-extrabold uppercase ${
                        offer.status === 'PENDING'
                          ? 'bg-amber-100 text-amber-800'
                          : offer.status === 'ACCEPTED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {offer.status}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-navy-900 mt-1">
                      Employer: {offer.employer_name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Wage: <strong className="text-emerald-700">₹{offer.wage}/day</strong> • Date: {offer.date} at {offer.time}
                    </div>
                    {offer.message && (
                      <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2 rounded-lg italic">
                        "{offer.message}"
                      </p>
                    )}
                  </div>

                  {offer.status === 'PENDING' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleRejectOffer(offer.id)}
                        className="px-4 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition min-h-[44px]"
                      >
                        {t('reject')}
                      </button>
                      <button
                        onClick={() => handleAcceptOffer(offer.id)}
                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow min-h-[44px]"
                      >
                        {t('accept')} Offer
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: ACTIVE JOBS & BOOKINGS */}
      {activeTab === 'active' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Your Bookings & Work Sessions</h2>
          {bookings.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <Calendar size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No bookings found.</p>
              <p className="text-xs text-slate-400 mt-1">When you accept an offer, confirmed bookings appear here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((booking) => (
                <div
                  key={booking.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy-900 text-base">{booking.job_title}</span>
                      <SpeakButton
                        text={`Booking for ${booking.job_title}. Employer ${booking.employer_name}. Location ${booking.location_name}. Date ${booking.date}. Wage ${booking.wage} rupees. Status: ${booking.status}.`}
                        size="sm"
                        label="Listen"
                      />
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        booking.status === 'ACTIVE'
                          ? 'bg-blue-100 text-blue-800 animate-pulse'
                          : booking.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : booking.status === 'COMPLETED'
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {booking.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 mt-1">
                      Employer: <strong>{booking.employer_name}</strong> • Location: {booking.location_name}
                    </div>
                    <div className="text-xs text-slate-600 mt-1 font-medium">
                      Date: {booking.date} • Hours: {booking.start_time?.slice(0, 5)} - {booking.end_time?.slice(0, 5)} • Pay: ₹{booking.wage}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setAgreementBookingId(booking.id)}
                      className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-brand-blue text-xs font-bold transition flex items-center gap-1.5 min-h-[44px]"
                    >
                      <FileText size={14} />
                      Work Agreement
                    </button>

                    {booking.status === 'CONFIRMED' && (
                      <button
                        onClick={() => handleStartBooking(booking.id)}
                        className="px-4 py-2 rounded-xl bg-brand-blue hover:bg-blue-600 text-white text-xs font-bold transition shadow min-h-[44px]"
                      >
                        Start Work Now
                      </button>
                    )}

                    {booking.status === 'COMPLETED' && (
                      <button
                        onClick={() =>
                          setRatingTarget({
                            bookingId: booking.id,
                            rateeId: booking.employer_id,
                            rateeName: booking.employer_name,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition shadow min-h-[44px] flex items-center gap-1"
                      >
                        <Star size={14} />
                        Rate Employer
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: PAYMENTS */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2">
            <AlertCircle size={18} className="text-amber-600 shrink-0" />
            <span>DEMO PAYMENT — NO REAL MONEY TRANSFERRED (Demonstration environment)</span>
          </div>

          <h2 className="text-lg font-bold text-navy-900">Recorded Earnings</h2>
          {payments.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <CreditCard size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No payments recorded yet.</p>
              <p className="text-xs text-slate-400 mt-1">Completed bookings will record payment transactions here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <div className="text-sm font-bold text-navy-900">{p.job_title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      From: {p.employer_name} • Ref: <span className="font-mono">{p.reference}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {new Date(p.timestamp).toLocaleString()}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-lg font-black text-emerald-700">₹{p.amount}</div>
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      p.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {p.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: WORK HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Verified Work History & Transactions</h2>
          {bookings.filter(b => b.status === 'COMPLETED').length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <Clock size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No completed jobs yet.</p>
              <p className="text-xs text-slate-400 mt-1">Your work history builds verified trust for future employers.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.filter(b => b.status === 'COMPLETED').map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy-900 text-base">{b.job_title}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        COMPLETED
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      Employer: {b.employer_name} • Date: {b.date} • Earnings: ₹{b.wage}
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      setRatingTarget({
                        bookingId: b.id,
                        rateeId: b.employer_id,
                        rateeName: b.employer_name,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1 min-h-[44px]"
                  >
                    <Star size={13} className="text-amber-500" />
                    Review
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 6: PROFILE & SKILLS */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm max-w-2xl">
          <h2 className="text-lg font-bold text-navy-900 mb-4">Edit Profile & Skills</h2>
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[44px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Preferred Wage (₹/day)
                </label>
                <input
                  type="number"
                  min="100"
                  step="50"
                  value={editWage}
                  onChange={(e) => setEditWage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Experience (Years)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editExp}
                  onChange={(e) => setEditExp(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Primary Location
              </label>
              <select
                value={editLocationId}
                onChange={(e) => setEditLocationId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[44px]"
              >
                <option value="">Select Location</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.region})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Select Your Skills
              </label>
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => {
                  const selected = selectedSkillIds.includes(skill.id);
                  return (
                    <button
                      type="button"
                      key={skill.id}
                      onClick={() => toggleSkill(skill.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition min-h-[44px] flex items-center gap-1.5 ${
                        selected
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {skill.name}
                      {selected && <span>✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow min-h-[44px] transition"
            >
              Save Profile Changes
            </button>
          </form>
        </div>
      )}

      {/* Tab 7: TRUST PROFILE */}
      {activeTab === 'trust' && trustProfile && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm max-w-2xl">
          <h2 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
            <ShieldCheck size={20} className="text-emerald-600" />
            Live Trust & Credibility Profile
          </h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
                <div className="text-2xl font-black text-navy-900">{trustProfile.completed_jobs_count}</div>
                <div className="text-xs text-slate-500 mt-1">Completed Jobs</div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
                <div className="text-2xl font-black text-amber-500">★ {trustProfile.average_rating.toFixed(1)}</div>
                <div className="text-xs text-slate-500 mt-1">{trustProfile.total_ratings_count} Reviews</div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
                <div className="text-2xl font-black text-slate-700">{trustProfile.cancellation_count}</div>
                <div className="text-xs text-slate-500 mt-1">Cancellations</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100 space-y-2 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="font-semibold">Verification Status:</span>
                <span className="font-bold text-emerald-700">{trustProfile.verification_status}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold">Phone Badge:</span>
                <span className="font-mono text-blue-700">{trustProfile.phone_verification_badge}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold">Registered Member Since:</span>
                <span>{new Date(trustProfile.member_since).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 8: VOICE ACCESS (Universal Telephone Settings) */}
      {activeTab === 'voice' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm max-w-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
                <PhoneCall size={20} className="text-emerald-600" />
                Universal Voice Access Settings
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Receive and accept WORKFORCE job calls on ANY mobile phone: Android smartphones, iPhones, feature phones, or basic keypad phones via normal voice call.
              </p>
            </div>
            <Link
              to="/telephone"
              className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow transition self-start sm:self-auto shrink-0"
            >
              <Phone size={14} />
              Open Phone Simulator
            </Link>
          </div>

          {!voiceSettings ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Loading voice preferences...
            </div>
          ) : (
            <form onSubmit={handleVoiceSettingsSave} className="space-y-5">
              {/* Phone Number Display */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Registered Telephone Number
                  </div>
                  <div className="text-sm font-mono font-black text-navy-900 mt-0.5">
                    {voiceSettings.phone || user?.phone || 'Not Registered'}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                  HOTLINE READY
                </span>
              </div>

              {/* Spoken Language Switcher */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Preferred Spoken Language / మాట్లాడే భాష / पसंदीदा भाषा
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'Telugu', label: 'తెలుగు (Telugu)', sub: 'Press 1' },
                    { id: 'Hindi', label: 'हिन्दी (Hindi)', sub: 'Press 2' },
                    { id: 'English', label: 'English', sub: 'Standard' },
                  ].map((langOpt) => {
                    const currentLang =
                      (voiceSettings.languages && voiceSettings.languages[0]) || 'English';
                    const isSelected =
                      currentLang.toLowerCase() === langOpt.id.toLowerCase();
                    return (
                      <button
                        type="button"
                        key={langOpt.id}
                        onClick={() =>
                          setVoiceSettings({
                            ...voiceSettings,
                            languages: [langOpt.id],
                          })
                        }
                        className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/80 text-emerald-900 shadow-sm ring-1 ring-emerald-500'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <span className="text-xs font-bold">{langOpt.label}</span>
                        <span className="text-[10px] text-slate-400 mt-1">{langOpt.sub}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  The telephone hotline automatically converses in your selected language.
                </p>
              </div>

              {/* Toggle: Voice Enabled */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                <div>
                  <label className="text-xs font-bold text-navy-900 block">
                    Enable Telephone Work Access
                  </label>
                  <span className="text-[11px] text-slate-500 block">
                    Allow calling 1800-WORKFORCE to hear and accept jobs via keypad (DTMF).
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={voiceSettings.voice_enabled ?? true}
                  onChange={(e) =>
                    setVoiceSettings({ ...voiceSettings, voice_enabled: e.target.checked })
                  }
                  className="w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                />
              </div>

              {/* Toggle: Outbound Alerts */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="text-xs font-bold text-navy-900 block">
                    Automated Job Alerts by Phone
                  </label>
                  <span className="text-[11px] text-slate-500 block">
                    Receive automated phone calls when high-matching jobs are posted nearby.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={voiceSettings.voice_job_alerts ?? true}
                  onChange={(e) =>
                    setVoiceSettings({ ...voiceSettings, voice_job_alerts: e.target.checked })
                  }
                  className="w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                />
              </div>

              {/* Toggle: Callback on Missed Call */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="text-xs font-bold text-navy-900 block">
                    Missed-Call Callback
                  </label>
                  <span className="text-[11px] text-slate-500 block">
                    If you give a missed call to the hotline, WORKFORCE calls back automatically.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={voiceSettings.callback_enabled ?? true}
                  onChange={(e) =>
                    setVoiceSettings({ ...voiceSettings, callback_enabled: e.target.checked })
                  }
                  className="w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                />
              </div>

              {/* Voice Security PIN */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  4-Digit Voice Security PIN (Optional)
                </label>
                <input
                  type="password"
                  maxLength={4}
                  placeholder="e.g. 1234"
                  value={voiceSettings.voice_pin || ''}
                  onChange={(e) =>
                    setVoiceSettings({ ...voiceSettings, voice_pin: e.target.value.replace(/\D/g, '') })
                  }
                  className="w-36 text-center text-sm font-mono font-bold tracking-widest rounded-xl border border-slate-300 p-2.5 bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Prevents unauthorized telephone acceptance if someone else uses your phone.
                </p>
              </div>

              {/* Call Window Hours */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Earliest Call Time
                  </label>
                  <input
                    type="time"
                    value={voiceSettings.preferred_call_window_start?.slice(0, 5) || '07:00'}
                    onChange={(e) =>
                      setVoiceSettings({
                        ...voiceSettings,
                        preferred_call_window_start: e.target.value,
                      })
                    }
                    className="w-full text-xs font-semibold rounded-xl border border-slate-300 p-2.5 bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Latest Call Time
                  </label>
                  <input
                    type="time"
                    value={voiceSettings.preferred_call_window_end?.slice(0, 5) || '20:00'}
                    onChange={(e) =>
                      setVoiceSettings({
                        ...voiceSettings,
                        preferred_call_window_end: e.target.value,
                      })
                    }
                    className="w-full text-xs font-semibold rounded-xl border border-slate-300 p-2.5 bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Consent Status Badge */}
              <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-xl text-xs text-blue-900 flex items-center justify-between">
                <div>
                  <span className="font-bold">Telephony Consent: </span>
                  <span>{voiceSettings.consent_status || 'CONSENTED'}</span>
                </div>
                <span className="text-[10px] text-blue-700">DPDP Act Compliant</span>
              </div>

              <button
                type="submit"
                disabled={voiceSaving}
                className="py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow min-h-[44px] transition disabled:opacity-50"
              >
                {voiceSaving ? 'Saving...' : 'Save Voice Preferences'}
              </button>
            </form>
          )}

          {/* Recent Telephone Activity */}
          <div className="pt-6 border-t border-slate-100">
            <h3 className="text-sm font-bold text-navy-900 mb-3 flex items-center gap-2">
              <Clock size={16} className="text-slate-500" />
              Recent Telephone Call History
            </h3>
            {callHistory.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                No telephone calls recorded yet. Try calling the hotline from the Phone Simulator!
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="p-3">Direction</th>
                      <th className="p-3">Language</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Related Job</th>
                      <th className="p-3">Duration</th>
                      <th className="p-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {callHistory.map((call) => (
                      <tr key={call.id} className="hover:bg-slate-50">
                        <td className="p-3 font-semibold">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            call.call_direction === 'INBOUND'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {call.call_direction}
                          </span>
                        </td>
                        <td className="p-3 font-mono uppercase">{call.language || 'en'}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            call.status === 'COMPLETED'
                              ? 'bg-slate-100 text-slate-800'
                              : call.status === 'IN_PROGRESS'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {call.status}
                          </span>
                        </td>
                        <td className="p-3 font-medium text-navy-900">
                          {call.job_title ? (
                            <span>{call.job_title} (₹{call.job_wage})</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="p-3 font-mono text-slate-600">
                          {call.duration_seconds ? `${call.duration_seconds}s` : '—'}
                        </td>
                        <td className="p-3 text-slate-500">
                          {new Date(call.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rating Modal */}
      {ratingTarget && (
        <RatingModal
          bookingId={ratingTarget.bookingId}
          rateeId={ratingTarget.rateeId}
          rateeName={ratingTarget.rateeName}
          onClose={() => setRatingTarget(null)}
          onSuccess={() => {
            setRatingTarget(null);
            setActionSuccess('Rating submitted successfully!');
            loadAllData();
          }}
        />
      )}

      {/* Voice Assistant Modal */}
      <VoiceAssistantModal
        isOpen={isVoiceAssistantOpen}
        onClose={() => setIsVoiceAssistantOpen(false)}
        role="WORKER"
        onActionCompleted={() => {
          loadAllData();
          setActionSuccess('Action completed via Voice Agent.');
        }}
      />

      {/* Work Agreement Modal */}
      {agreementBookingId && (
        <WorkAgreementModal
          bookingId={agreementBookingId}
          isOpen={true}
          onClose={() => setAgreementBookingId(null)}
          isWorker={true}
          onSigned={() => {
            loadAllData();
            setActionSuccess('Work agreement digitally signed!');
          }}
        />
      )}

      {/* Floating Accessible Voice Assistant Launcher */}
      <button
        onClick={() => setIsVoiceAssistantOpen(true)}
        className="fixed bottom-6 right-6 z-40 bg-gradient-to-r from-brand-blue to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-bold py-3.5 px-5 rounded-full shadow-2xl flex items-center gap-2.5 transition-all transform hover:scale-105 active:scale-95 focus:outline-none focus:ring-4 focus:ring-blue-300"
        aria-label="Speak to WORKFORCE AI Agent"
      >
        <Sparkles size={20} className="text-amber-300 animate-pulse" />
        <span className="text-sm">Speak to WORKFORCE</span>
      </button>
    </div>
  );
};
