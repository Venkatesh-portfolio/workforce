import {
  AlertCircle,
  Award,
  Bot,
  Briefcase,
  Building,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  FileText,
  Filter,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  XCircle
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { RatingModal } from '../components/RatingModal';
import { TrustBadge } from '../components/TrustBadge';
import { SpeakButton } from '../components/ui/SpeakButton';
import { VoiceAssistantModal } from '../components/voice/VoiceAssistantModal';
import { WorkAgreementModal } from '../components/agreements/WorkAgreementModal';
import { CancellationRecoveryModal } from '../components/recovery/CancellationRecoveryModal';
import { MembershipModal } from '../components/membership/MembershipModal';
import { useAuth } from '../context/AuthContext';

export const EmployerDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const pathTab = location.pathname === '/employer/activity' ? 'bookings' : 'find-workers';
  const activeTab = searchParams.get('tab') || pathTab;

  const changeTab = (tab: string) => {
    if (tab === 'find-workers') {
      navigate('/employer/find-workers');
    } else {
      navigate(`/employer/activity${tab === 'bookings' ? '' : `?tab=${tab}`}`);
    }
  };

  // Data states
  const [workers, setWorkers] = useState<any[]>([]);
  const [myJobs, setMyJobs] = useState<any[]>([]);
  const [sentOffers, setSentOffers] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [skills, setSkills] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);

  // Search/Filter states
  const [searchLocationId, setSearchLocationId] = useState('');
  const [searchSkillId, setSearchSkillId] = useState('');

  // Post Job form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Construction');
  const [description, setDescription] = useState('');
  const [jobLocationId, setJobLocationId] = useState('');
  const [workersNeeded, setWorkersNeeded] = useState('2');
  const [jobDate, setJobDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('17:30');
  const [wage, setWage] = useState('800');
  const [paymentFrequency, setPaymentFrequency] = useState<'DAILY' | 'HOURLY' | 'TOTAL'>('DAILY');
  const [minExperience, setMinExperience] = useState('1');
  const [requiredSkillIds, setRequiredSkillIds] = useState<string[]>([]);

  // AI Natural Language Parser State
  const [nlPrompt, setNlPrompt] = useState(
    'I need three construction helpers tomorrow near Karimnagar. Pay is 800 rupees per day.'
  );
  const [nlParsing, setNlParsing] = useState(false);
  const [nlResult, setNlResult] = useState<any | null>(null);

  // Offer sending modal state
  const [offerModalWorker, setOfferModalWorker] = useState<any | null>(null);
  const [selectedJobIdForOffer, setSelectedJobIdForOffer] = useState('');
  const [offerWage, setOfferWage] = useState('800');
  const [offerMessage, setOfferMessage] = useState('');

  // Rating modal state
  const [ratingTarget, setRatingTarget] = useState<{
    bookingId: string;
    rateeId: string;
    rateeName: string;
  } | null>(null);

  // Dubai Platform Upgrades Modal States
  const [isVoiceAssistantOpen, setIsVoiceAssistantOpen] = useState(false);
  const [agreementBookingId, setAgreementBookingId] = useState<string | null>(null);
  const [recoveryBookingId, setRecoveryBookingId] = useState<string | null>(null);
  const [isMembershipModalOpen, setIsMembershipModalOpen] = useState(false);
  const [currentMembership, setCurrentMembership] = useState<any | null>(null);

  // Status feedback
  const [loading, setLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [callingOfferId, setCallingOfferId] = useState<string | null>(null);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setActionError(null);
    try {
      const [wRes, jRes, oRes, bRes, pRes, sRes, lRes, mRes] = await Promise.all([
        api.getWorkers({
          location_id: searchLocationId || undefined,
          skill_id: searchSkillId || undefined,
        }).catch(() => []),
        api.getMyJobs().catch(() => []),
        api.getEmployerOffers().catch(() => []),
        api.getEmployerBookings().catch(() => []),
        api.getPayments().catch(() => []),
        api.getSkills().catch(() => []),
        api.getLocations().catch(() => []),
        api.getCurrentMembership().catch(() => null),
      ]);

      setWorkers(wRes);
      setMyJobs(jRes);
      setSentOffers(oRes);
      setBookings(bRes);
      setPayments(pRes);
      setSkills(sRes);
      setLocations(lRes);
      if (mRes) setCurrentMembership(mRes);

      if (lRes.length > 0 && !jobLocationId) {
        setJobLocationId(lRes[0].id);
      }
    } catch (err: any) {
      console.error('Error loading employer data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user, searchLocationId, searchSkillId]);

  // Handle Natural Language Parse
  const handleParseNL = async () => {
    if (!nlPrompt.trim()) return;
    setNlParsing(true);
    setActionError(null);
    try {
      const parsed = await api.parseNLJob(nlPrompt);
      setNlResult(parsed);
      // Pre-fill standard fields with parsed values
      setTitle(parsed.title);
      setCategory(parsed.category);
      setWorkersNeeded(String(parsed.workers_needed));
      setJobDate(parsed.date);
      setStartTime(parsed.start_time);
      setEndTime(parsed.end_time);
      setWage(String(parsed.wage));
      setPaymentFrequency(parsed.payment_frequency);
      setMinExperience(String(parsed.min_experience));
      setDescription(parsed.description);
      if (parsed.location_id) setJobLocationId(parsed.location_id);
    } catch (err: any) {
      setActionError(err.message || 'Failed to parse natural language job.');
    } finally {
      setNlParsing(false);
    }
  };

  // Handle Create Job Form Submission
  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    setLoading(true);

    try {
      await api.createJob({
        title,
        category,
        description,
        location_id: jobLocationId || undefined,
        workers_needed: parseInt(workersNeeded, 10),
        date: jobDate,
        start_time: startTime,
        end_time: endTime,
        wage: parseFloat(wage),
        payment_frequency: paymentFrequency,
        min_experience: parseInt(minExperience, 10),
        required_skill_ids: requiredSkillIds,
      });

      setActionSuccess(`Job "${title}" published successfully to live marketplace!`);
      setNlResult(null);
      loadData();
      changeTab('manage-jobs');
    } catch (err: any) {
      setActionError(err.message || 'Failed to create job.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Send Offer
  const handleSendOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerModalWorker || !selectedJobIdForOffer) return;
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.sendOffer({
        job_id: selectedJobIdForOffer,
        worker_id: offerModalWorker.user_id,
        wage: parseFloat(offerWage),
        message: offerMessage,
      });
      setActionSuccess(`Offer sent to ${offerModalWorker.name}!`);
      setOfferModalWorker(null);
      loadData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to send offer.');
    }
  };

  // Handle Telephone Call Worker for Pending Offer
  const handleCallWorker = async (offerId: string, workerName: string) => {
    setActionError(null);
    setActionSuccess(null);
    setCallingOfferId(offerId);
    try {
      const res = await api.callWorker({ offerId });
      setActionSuccess(
        `Telephone call successfully initiated to ${workerName} (Call ID: ${res.callId}). Worker can press 1 on keypad to confirm booking!`
      );
    } catch (err: any) {
      setActionError(err.message || 'Failed to dispatch telephone call.');
    } finally {
      setCallingOfferId(null);
    }
  };

  // Handle Complete Work
  const handleCompleteWork = async (bookingId: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.completeBooking(bookingId);
      setActionSuccess('Work marked as complete! Demo payment created and worker notified.');
      loadData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to complete booking.');
    }
  };

  // Handle Confirm Demo Payment
  const handleConfirmPayment = async (paymentId: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await api.confirmPayment(paymentId);
      setActionSuccess('DEMO PAYMENT RECORDED — NO REAL MONEY TRANSFERRED');
      loadData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to confirm payment.');
    }
  };

  const toggleRequiredSkill = (sId: string) => {
    if (requiredSkillIds.includes(sId)) {
      setRequiredSkillIds(requiredSkillIds.filter((id) => id !== sId));
    } else {
      setRequiredSkillIds([...requiredSkillIds, sId]);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Employer Header Card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-blue text-white font-black text-2xl flex items-center justify-center shadow-md">
            {profile?.business_name ? profile.business_name.charAt(0).toUpperCase() : 'E'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-navy-900">
                {profile?.business_name || 'Employer Account'}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-blue-100 text-blue-800 border border-blue-300">
                EMPLOYER
              </span>
              {currentMembership?.plan_type === 'PRO_EMPLOYER' ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-100 text-purple-800 border border-purple-300 flex items-center gap-1">
                  <Sparkles size={11} className="text-purple-600" /> PRO SUBSCRIBER
                </span>
              ) : (
                <button
                  onClick={() => setIsMembershipModalOpen(true)}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 transition"
                >
                  FREE TIER • Upgrade
                </button>
              )}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Contact: {profile?.contact_name || user?.email} • Category: {profile?.category}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <TrustBadge verificationStatus={profile?.verification_status || 'PENDING'} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsVoiceAssistantOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 min-h-[44px]"
          >
            <Sparkles size={16} />
            Speak to WORKFORCE
          </button>
          <button
            onClick={() => setIsMembershipModalOpen(true)}
            className="px-4 py-2.5 rounded-xl border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-800 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5 min-h-[44px]"
          >
            <Award size={15} className="text-purple-600" />
            {currentMembership?.plan_type === 'PRO_EMPLOYER' ? 'Pro Plan Active' : 'Upgrade Pro (₹499)'}
          </button>
          <button
            onClick={() => changeTab('post')}
            className="px-5 py-3 rounded-xl bg-brand-blue hover:bg-blue-600 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 min-h-[44px]"
          >
            <Plus size={18} />
            Post New Job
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

      {/* Tabs Header */}
      <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pb-2 mb-6 text-sm font-semibold">
        {[
          { id: 'find-workers', label: 'Find Workers', count: workers.length },
          { id: 'post', label: '+ Post Job' },
          { id: 'manage-jobs', label: 'My Jobs', count: myJobs.length },
          { id: 'offers', label: 'Sent Offers', count: sentOffers.length },
          { id: 'bookings', label: 'Active Bookings', count: bookings.filter(b => ['CONFIRMED', 'ACTIVE'].includes(b.status)).length },
          { id: 'payments', label: 'Payments', count: payments.length },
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

      {/* Tab 1: FIND WORKERS */}
      {activeTab === 'find-workers' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 uppercase">
              <Filter size={14} /> Filter Workers:
            </div>
            <select
              value={searchLocationId}
              onChange={(e) => setSearchLocationId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
            >
              <option value="">All Locations</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>

            <select
              value={searchSkillId}
              onChange={(e) => setSearchSkillId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
            >
              <option value="">All Skills</option>
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            {(searchLocationId || searchSkillId) && (
              <button
                onClick={() => {
                  setSearchLocationId('');
                  setSearchSkillId('');
                }}
                className="text-xs font-semibold text-brand-blue hover:underline"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Workers Grid */}
          {workers.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <Users size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No workers match the selected criteria.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {workers.map((w) => (
                <div
                  key={w.user_id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-lg flex items-center justify-center">
                          {w.name ? w.name.charAt(0) : 'W'}
                        </div>
                        <div>
                          <h3 className="font-bold text-navy-900 text-base">{w.name}</h3>
                          <span className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin size={12} className="text-slate-400" />
                            {w.location_name || 'Telangana'}
                          </span>
                        </div>
                      </div>

                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        w.availability_status === 'AVAILABLE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : w.availability_status === 'WORKING'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {w.availability_status}
                      </span>
                    </div>

                    <div className="mt-3">
                      <TrustBadge
                        verificationStatus={w.verification_status}
                        completedJobs={w.completed_jobs}
                        averageRating={w.rating}
                        totalRatings={w.total_ratings}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1">
                      {w.skills && w.skills.map((s: any) => (
                        <span key={s.id} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium">
                          {s.name}
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-500">{w.experience_years} yrs exp</span>
                      <span className="text-emerald-700 font-bold text-sm">₹{w.preferred_wage}/day</span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/employer/workers/${w.user_id}`)}
                      className="min-h-11 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                    >
                      View profile
                    </button>
                    <button
                      onClick={() => {
                        setOfferModalWorker(w);
                        setOfferWage(String(w.preferred_wage || 800));
                        if (myJobs.length > 0) setSelectedJobIdForOffer(myJobs[0].id);
                      }}
                      className="min-h-11 rounded-lg bg-brand-blue px-3 text-xs font-bold text-white transition hover:bg-blue-600"
                    >
                      <Send size={14} />
                      Send Job Offer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: POST JOB (STANDARD & AI PARSER) */}
      {activeTab === 'post' && (
        <div className="space-y-6 max-w-3xl">
          {/* AI Natural Language Assistant Box */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles size={20} className="text-brand-blue" />
              <h2 className="text-base font-bold text-navy-900">
                AI Natural-Language Job Creator
              </h2>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Type or paste what you need in plain language. Our parser extracts requirements and populates the confirmation fields below.
            </p>

            <div className="space-y-3">
              <textarea
                rows={2}
                value={nlPrompt}
                onChange={(e) => setNlPrompt(e.target.value)}
                placeholder="e.g. I need three construction helpers tomorrow near Karimnagar. Pay is 800 rupees per day."
                className="w-full p-3 rounded-xl border border-blue-200 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none bg-white"
              />

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleParseNL}
                  disabled={nlParsing}
                  className="px-5 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-600 text-white text-xs font-bold shadow transition flex items-center gap-2 min-h-[44px]"
                >
                  <Bot size={16} />
                  {nlParsing ? 'Extracting Parameters...' : 'Extract Job Details'}
                </button>

                {nlResult && (
                  <span className={`px-2.5 py-1 rounded text-[11px] font-bold tracking-wider uppercase ${
                    nlResult.parser_mode === 'AI IMPLEMENTED'
                      ? 'bg-purple-100 text-purple-800 border border-purple-300'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  }`}>
                    {nlResult.parser_mode}
                  </span>
                )}
              </div>
            </div>

            {nlResult && (
              <div className="mt-4 p-4 rounded-xl bg-white border border-blue-200 text-xs space-y-1.5">
                <div className="font-bold text-slate-800">Extracted Job Parameters (Please review below):</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-slate-600 mt-2">
                  <div><strong>Title:</strong> {nlResult.title}</div>
                  <div><strong>Category:</strong> {nlResult.category}</div>
                  <div><strong>Workers:</strong> {nlResult.workers_needed}</div>
                  <div><strong>Location:</strong> {nlResult.location_name}</div>
                  <div><strong>Wage:</strong> ₹{nlResult.wage}/{nlResult.payment_frequency.toLowerCase()}</div>
                  <div><strong>Date:</strong> {nlResult.date}</div>
                </div>
              </div>
            )}
          </div>

          {/* Confirmation & Publish Job Form */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h3 className="text-base font-bold text-navy-900 mb-4">Confirm & Publish Job</h3>
            <form onSubmit={handleCreateJob} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Job Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Construction Helpers Needed"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Workers Needed (Capacity)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={workersNeeded}
                    onChange={(e) => setWorkersNeeded(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Location
                  </label>
                  <select
                    value={jobLocationId}
                    onChange={(e) => setJobLocationId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Wage (₹)
                  </label>
                  <input
                    type="number"
                    min="100"
                    step="50"
                    required
                    value={wage}
                    onChange={(e) => setWage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Payment Frequency
                  </label>
                  <select
                    value={paymentFrequency}
                    onChange={(e) => setPaymentFrequency(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  >
                    <option value="DAILY">DAILY</option>
                    <option value="HOURLY">HOURLY</option>
                    <option value="TOTAL">TOTAL</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={jobDate}
                    onChange={(e) => setJobDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Required Skills
                </label>
                <div className="flex flex-wrap gap-2">
                  {skills.map((s) => {
                    const selected = requiredSkillIds.includes(s.id);
                    return (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => toggleRequiredSkill(s.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition min-h-[44px] flex items-center gap-1 ${
                          selected
                            ? 'bg-brand-blue text-white shadow-sm'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {s.name}
                        {selected && <span>✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Work Description & Requirements
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe key duties, safety instructions, or site address..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-brand-blue hover:bg-blue-600 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 min-h-[44px]"
              >
                {loading ? 'Publishing Job...' : 'Publish Job to Live Marketplace'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Tab 3: MY JOBS (MANAGE CAPACITY & STATUS) */}
      {activeTab === 'manage-jobs' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Your Posted Jobs & Capacity</h2>
          {myJobs.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <Briefcase size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">You haven't posted any jobs yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myJobs.map((j) => (
                <div
                  key={j.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-navy-900 text-base">{j.title}</h3>
                      <SpeakButton
                        text={`${j.title}. Category ${j.category}. Location ${j.location_name}. Wage ${j.wage} rupees. Date ${j.date}. ${j.workers_confirmed} of ${j.workers_needed} workers confirmed.`}
                        size="sm"
                        label="Listen"
                      />
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        j.status === 'OPEN'
                          ? 'bg-blue-100 text-blue-800'
                          : j.status === 'PARTIALLY_FILLED'
                          ? 'bg-amber-100 text-amber-800'
                          : j.status === 'FILLED'
                          ? 'bg-purple-100 text-purple-800'
                          : j.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : j.status === 'COMPLETED'
                          ? 'bg-slate-100 text-slate-800'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {j.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 mt-1">
                      {j.category} • {j.location_name} • ₹{j.wage}/{j.payment_frequency.toLowerCase()} • {j.date}
                    </div>

                    {/* Capacity Enforced Bar */}
                    <div className="mt-3 flex items-center gap-2">
                      <div className="w-36 h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{
                            width: `${Math.min(
                              100,
                              (j.workers_confirmed / j.workers_needed) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-700">
                        {j.workers_confirmed} of {j.workers_needed} confirmed
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/employer/jobs/${j.id}`)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold transition min-h-[44px]"
                    >
                      Job details
                    </button>
                    <button
                      onClick={() => {
                        changeTab('find-workers');
                        if (j.location_id) setSearchLocationId(j.location_id);
                      }}
                      className="px-4 py-2 rounded-xl border border-brand-blue text-brand-blue hover:bg-blue-50 text-xs font-bold transition min-h-[44px]"
                    >
                      Find Workers
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: SENT OFFERS */}
      {activeTab === 'offers' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Sent Offers</h2>
          {sentOffers.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <Send size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No offers sent yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {sentOffers.map((o) => (
                <div
                  key={o.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-navy-900 text-sm">
                      Offer to {o.worker_name} for "{o.job_title}"
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Wage: ₹{o.wage}/day • Sent: {new Date(o.created_at).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {o.status === 'PENDING' && (
                      <button
                        onClick={() => handleCallWorker(o.id, o.worker_name)}
                        disabled={callingOfferId === o.id}
                        className="py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm min-h-[36px] disabled:opacity-50"
                        title="Call worker directly with automated job offer telephone flow"
                      >
                        <PhoneCall size={13} />
                        <span>{callingOfferId === o.id ? 'Calling...' : 'Call Worker'}</span>
                      </button>
                    )}
                    <span className={`px-2.5 py-1 rounded text-xs font-bold uppercase ${
                      o.status === 'PENDING'
                        ? 'bg-amber-100 text-amber-800'
                        : o.status === 'ACCEPTED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      {o.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: BOOKINGS & COMPLETE WORK */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Bookings & Completion Control</h2>
          {bookings.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <Calendar size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No bookings recorded yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy-900 text-base">{b.job_title}</span>
                      <SpeakButton
                        text={`Booking for ${b.job_title}. Assigned worker: ${b.worker_name}. Phone: ${b.worker_phone || 'Protected'}. Date: ${b.date}. Wage: ${b.wage} rupees. Status: ${b.status}.`}
                        size="sm"
                        label="Listen"
                      />
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        b.status === 'ACTIVE'
                          ? 'bg-blue-100 text-blue-800'
                          : b.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.status === 'CANCELLED'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {b.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      Assigned Worker: <strong>{b.worker_name}</strong> (Phone: {b.worker_phone || 'Protected until confirmed'})
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Date: {b.date} • Wage: ₹{b.wage}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setAgreementBookingId(b.id)}
                      className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-brand-blue text-xs font-bold transition flex items-center gap-1.5 min-h-[44px]"
                    >
                      <FileText size={14} />
                      Agreement
                    </button>

                    {b.status === 'CANCELLED' && (
                      <button
                        onClick={() => setRecoveryBookingId(b.id)}
                        className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition flex items-center gap-1.5 min-h-[44px]"
                      >
                        <RefreshCw size={14} />
                        Find Replacement
                      </button>
                    )}

                    {['CONFIRMED', 'ACTIVE'].includes(b.status) && (
                      <button
                        onClick={() => handleCompleteWork(b.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow min-h-[44px]"
                      >
                        Mark Work Completed
                      </button>
                    )}

                    {b.status === 'COMPLETED' && (
                      <button
                        onClick={() =>
                          setRatingTarget({
                            bookingId: b.id,
                            rateeId: b.worker_id,
                            rateeName: b.worker_name,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition shadow min-h-[44px] flex items-center gap-1"
                      >
                        <Star size={14} />
                        Rate Worker
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 6: PAYMENTS */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2">
            <AlertCircle size={18} className="text-amber-600 shrink-0" />
            <span>DEMO PAYMENT — NO REAL MONEY TRANSFERRED (Demonstration payment gateway)</span>
          </div>

          <h2 className="text-lg font-bold text-navy-900">Worker Payout Records</h2>
          {payments.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <CreditCard size={36} className="mx-auto text-slate-300 mb-3" />
              <p className="font-semibold">No payments yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-navy-900 text-sm">Payout to {p.worker_name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Job: {p.job_title} • Ref: <span className="font-mono">{p.reference}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-base font-black text-emerald-700">₹{p.amount}</div>
                      <span className={`px-2 py-0.2 rounded text-[10px] font-bold uppercase ${
                        p.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {p.status}
                      </span>
                    </div>

                    {p.status === 'PENDING' && (
                      <button
                        onClick={() => handleConfirmPayment(p.id)}
                        className="px-4 py-2 rounded-xl bg-brand-blue hover:bg-blue-600 text-white text-xs font-bold shadow min-h-[44px]"
                      >
                        Confirm Demo Payment
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Send Offer Modal */}
      {offerModalWorker && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="font-bold text-base text-navy-900 mb-3">
              Send Job Offer to {offerModalWorker.name}
            </h3>

            {myJobs.length === 0 ? (
              <div className="text-xs text-slate-600">
                You must post a job before you can dispatch offers.{' '}
                <button
                  onClick={() => {
                    setOfferModalWorker(null);
                    changeTab('post');
                  }}
                  className="text-brand-blue font-bold hover:underline"
                >
                  Post a job now
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendOfferSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Select Job
                  </label>
                  <select
                    value={selectedJobIdForOffer}
                    onChange={(e) => setSelectedJobIdForOffer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  >
                    {myJobs
                      .filter((j) => ['OPEN', 'PARTIALLY_FILLED'].includes(j.status))
                      .map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title} (Confirmed: {j.workers_confirmed}/{j.workers_needed})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Offered Wage (₹/day)
                  </label>
                  <input
                    type="number"
                    min="100"
                    step="50"
                    required
                    value={offerWage}
                    onChange={(e) => setOfferWage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Direct Message to Worker
                  </label>
                  <textarea
                    rows={2}
                    value={offerMessage}
                    onChange={(e) => setOfferMessage(e.target.value)}
                    placeholder="e.g. Please arrive at Karimnagar site by 8:30 AM."
                    className="w-full p-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOfferModalWorker(null)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-300 font-semibold text-xs text-slate-700 hover:bg-slate-50 min-h-[44px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-600 font-bold text-xs text-white shadow min-h-[44px]"
                  >
                    Send Offer
                  </button>
                </div>
              </form>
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
            loadData();
          }}
        />
      )}

      {/* Voice Assistant Modal */}
      <VoiceAssistantModal
        isOpen={isVoiceAssistantOpen}
        onClose={() => setIsVoiceAssistantOpen(false)}
        role="EMPLOYER"
        onActionCompleted={() => {
          loadData();
          setActionSuccess('Action completed via Voice Agent.');
        }}
      />

      {/* Work Agreement Modal */}
      {agreementBookingId && (
        <WorkAgreementModal
          bookingId={agreementBookingId}
          isOpen={true}
          onClose={() => setAgreementBookingId(null)}
          isWorker={false}
          onSigned={() => {
            loadData();
          }}
        />
      )}

      {/* Cancellation Recovery Modal */}
      {recoveryBookingId && (
        <CancellationRecoveryModal
          bookingId={recoveryBookingId}
          isOpen={true}
          onClose={() => setRecoveryBookingId(null)}
          onOffersDispatched={() => {
            setRecoveryBookingId(null);
            setActionSuccess('Replacement offers dispatched to top matched workers.');
            loadData();
          }}
        />
      )}

      {/* Membership Modal */}
      <MembershipModal
        isOpen={isMembershipModalOpen}
        onClose={() => setIsMembershipModalOpen(false)}
        currentTier={currentMembership?.plan_type || 'FREE_EMPLOYER'}
        role="EMPLOYER"
        onUpgraded={() => {
          loadData();
          setActionSuccess('Membership tier upgraded successfully!');
        }}
      />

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
