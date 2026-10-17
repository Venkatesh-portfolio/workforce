import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle,
  Clock,
  Coins,
  FileCheck,
  FileText,
  Filter,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  XCircle
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  // Metrics & Charts
  const [metrics, setMetrics] = useState<any | null>(null);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [pendingVerifications, setPendingVerifications] = useState<any[]>([]);
  const [disputesList, setDisputesList] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Search & Filters
  const [userSearch, setUserSearch] = useState('');
  const [auditEventFilter, setAuditEventFilter] = useState('');

  // Resolution modal
  const [selectedDispute, setSelectedDispute] = useState<any | null>(null);
  const [resolutionText, setResolutionText] = useState('');

  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [mRes, uRes, vRes, dRes, aRes] = await Promise.all([
        api.getAdminMetrics().catch(() => null),
        api.getAdminUsers({ search: userSearch || undefined }).catch(() => []),
        api.getPendingVerifications().catch(() => []),
        api.getDisputes().catch(() => []),
        api.getAuditLogs({ event: auditEventFilter || undefined }).catch(() => []),
      ]);

      setMetrics(mRes);
      setUsersList(uRes);
      setPendingVerifications(vRes);
      setDisputesList(dRes);
      setAuditLogs(aRes);
    } catch (err: any) {
      console.error('Error loading admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [userSearch, auditEventFilter]);

  // Handle Verify User
  const handleVerify = async (userId: string, status: 'VERIFIED' | 'REJECTED') => {
    try {
      await api.verifyUser(userId, status);
      setActionMessage(`Verification ${status.toLowerCase()}!`);
      loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Action failed.');
    }
  };

  // Handle Suspend / Activate User
  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await api.updateUserStatus(userId, nextStatus);
      setActionMessage(`User status updated to ${nextStatus}.`);
      loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Action failed.');
    }
  };

  // Handle Dispute Resolution
  const handleResolveDisputeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDispute || !resolutionText.trim()) return;
    try {
      await api.resolveDispute(selectedDispute.id, {
        resolution: resolutionText,
        status: 'RESOLVED',
      });
      setSelectedDispute(null);
      setResolutionText('');
      setActionMessage('Dispute marked as RESOLVED.');
      loadAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to resolve dispute.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="bg-navy-900 text-white rounded-2xl p-6 shadow-md mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-navy-800">
        <div>
          <div className="flex items-center gap-2">
            <Shield size={22} className="text-amber-400" />
            <h1 className="text-xl font-bold tracking-tight">Platform Operations & Live DB Console</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time PostgreSQL telemetry, user verification approvals, and tamper-evident audit logs.
          </p>
        </div>

        <button
          onClick={loadAdminData}
          className="p-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white border border-navy-700 text-xs font-semibold flex items-center gap-1.5 transition min-h-[44px]"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh Live Data
        </button>
      </div>

      {actionMessage && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between">
          <span>{actionMessage}</span>
          <button onClick={() => setActionMessage(null)}>✕</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pb-2 mb-6 text-sm font-semibold">
        {[
          { id: 'overview', label: 'Live Metrics & Charts' },
          { id: 'users', label: 'Users Directory', count: usersList.length },
          { id: 'verifications', label: 'Pending Verifications', count: pendingVerifications.length },
          { id: 'disputes', label: 'Disputes Console', count: disputesList.filter(d => d.status === 'OPEN').length },
          { id: 'audit', label: 'Audit Trail', count: auditLogs.length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSearchParams({ tab: tab.id })}
            className={`px-4 py-2 rounded-xl whitespace-nowrap transition flex items-center gap-2 min-h-[44px] ${
              activeTab === tab.id
                ? 'bg-navy-800 text-white shadow'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count != null && tab.count > 0 && (
              <span className={`px-2 py-0.2 rounded-full text-xs font-bold ${
                activeTab === tab.id ? 'bg-amber-400 text-navy-900' : 'bg-slate-200 text-slate-800'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: OVERVIEW METRICS & CHARTS */}
      {activeTab === 'overview' && metrics && (
        <div className="space-y-6">
          {/* 10 Core KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Workers</span>
              <div className="text-2xl font-black text-navy-900 mt-1">{metrics.cards.total_workers}</div>
              <span className="text-[10px] text-emerald-600 font-semibold">{metrics.cards.available_workers} available</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Employers</span>
              <div className="text-2xl font-black text-navy-900 mt-1">{metrics.cards.total_employers}</div>
              <span className="text-[10px] text-slate-400 font-semibold">Registered</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Open Jobs</span>
              <div className="text-2xl font-black text-brand-blue mt-1">{metrics.cards.open_jobs}</div>
              <span className="text-[10px] text-slate-500 font-semibold">{metrics.cards.active_jobs} active now</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Completed Jobs</span>
              <div className="text-2xl font-black text-emerald-600 mt-1">{metrics.cards.completed_jobs}</div>
              <span className="text-[10px] text-emerald-700 font-semibold">{metrics.cards.completion_rate}% success rate</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Matches</span>
              <div className="text-2xl font-black text-purple-600 mt-1">{metrics.cards.total_matches}</div>
              <span className="text-[10px] text-slate-400 font-semibold">Algorithmic</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Bookings</span>
              <div className="text-2xl font-black text-navy-900 mt-1">{metrics.cards.total_bookings}</div>
              <span className="text-[10px] text-slate-400 font-semibold">Platform confirmed</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Payouts</span>
              <div className="text-2xl font-black text-emerald-700 mt-1">₹{metrics.cards.total_payments_amount}</div>
              <span className="text-[10px] text-slate-400 font-semibold">{metrics.cards.total_payments_count} demo txns</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Open Disputes</span>
              <div className={`text-2xl font-black mt-1 ${
                metrics.cards.open_disputes > 0 ? 'text-red-600' : 'text-slate-400'
              }`}>
                {metrics.cards.open_disputes}
              </div>
              <span className="text-[10px] text-slate-400 font-semibold">Requires arbitration</span>
            </div>
          </div>

          {/* Charts & Breakdown Visuals */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Jobs by Category */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-sm text-navy-900 mb-3 flex items-center gap-1.5">
                <BarChart3 size={16} className="text-brand-blue" />
                Jobs by Category
              </h3>
              <div className="space-y-2">
                {metrics.charts.jobs_by_category.length === 0 ? (
                  <p className="text-xs text-slate-400">No category telemetry.</p>
                ) : (
                  metrics.charts.jobs_by_category.map((cat: any) => (
                    <div key={cat.category} className="text-xs">
                      <div className="flex justify-between font-medium mb-0.5">
                        <span>{cat.category}</span>
                        <span className="font-bold">{cat.count}</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-blue rounded-full"
                          style={{
                            width: `${Math.min(100, (cat.count / 10) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Worker Availability Breakdown */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-sm text-navy-900 mb-3 flex items-center gap-1.5">
                <Users size={16} className="text-emerald-600" />
                Worker Live States
              </h3>
              <div className="space-y-2">
                {metrics.charts.worker_availability.map((st: any) => (
                  <div key={st.availability_status} className="text-xs">
                    <div className="flex justify-between font-medium mb-0.5">
                      <span>{st.availability_status}</span>
                      <span className="font-bold">{st.count}</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          st.availability_status === 'AVAILABLE'
                            ? 'bg-emerald-500'
                            : st.availability_status === 'WORKING'
                            ? 'bg-blue-500'
                            : 'bg-slate-400'
                        }`}
                        style={{
                          width: `${Math.min(100, (st.count / metrics.cards.total_workers) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Match Score Distribution */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-sm text-navy-900 mb-3 flex items-center gap-1.5">
                <TrendingUp size={16} className="text-purple-600" />
                Match Score Distribution
              </h3>
              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span>90%+ Strong Compatibility</span>
                    <span className="font-bold">{metrics.charts.match_distribution?.score_90_plus || 0}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: '40%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span>75% - 89% Suitable</span>
                    <span className="font-bold">{metrics.charts.match_distribution?.score_75_90 || 0}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: '30%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span>50% - 74% Moderate</span>
                    <span className="font-bold">{metrics.charts.match_distribution?.score_50_75 || 0}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: '20%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span>&lt;50% Distant / Mismatch</span>
                    <span className="font-bold">{metrics.charts.match_distribution?.under_50 || 0}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full">
                    <div className="h-full bg-slate-400 rounded-full" style={{ width: '10%' }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: USERS DIRECTORY & STATUS MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div className="relative max-w-sm w-full">
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user email, phone, or name..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-blue focus:outline-none min-h-[44px]"
              />
              <Search size={14} className="absolute left-3 top-3.5 text-slate-400" />
            </div>
            <span className="text-xs text-slate-500 font-semibold">{usersList.length} users registered</span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4">
                        <div className="font-bold text-navy-900">{u.display_name}</div>
                        <div className="text-slate-400 text-[11px]">{u.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.role === 'ADMIN'
                            ? 'bg-amber-100 text-amber-900'
                            : u.role === 'EMPLOYER'
                            ? 'bg-blue-100 text-blue-900'
                            : 'bg-emerald-100 text-emerald-900'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{u.phone}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[11px] text-slate-600">
                        {u.verification_status}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {u.role !== 'ADMIN' && (
                          <button
                            onClick={() => handleToggleUserStatus(u.id, u.status)}
                            className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition min-h-[44px] ${
                              u.status === 'ACTIVE'
                                ? 'border border-red-200 text-red-600 hover:bg-red-50'
                                : 'bg-emerald-600 text-white hover:bg-emerald-500'
                            }`}
                          >
                            {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: PENDING VERIFICATIONS */}
      {activeTab === 'verifications' && (
        <div className="space-y-4">
          <h2 className="text-base font-bold text-navy-900">Review Pending Profile Verifications</h2>
          {pendingVerifications.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <UserCheck size={36} className="mx-auto text-emerald-500 mb-3" />
              <p className="font-semibold">All profiles are currently verified!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingVerifications.map((v) => (
                <div
                  key={v.user_id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy-900 text-sm">{v.name}</span>
                      <span className="px-2 py-0.2 rounded text-[10px] font-bold bg-slate-100 text-slate-700 uppercase">
                        {v.role}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Email: {v.email} • Phone: {v.phone}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleVerify(v.user_id, 'REJECTED')}
                      className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition min-h-[44px]"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleVerify(v.user_id, 'VERIFIED')}
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow min-h-[44px]"
                    >
                      Approve & Verify
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: DISPUTES CONSOLE */}
      {activeTab === 'disputes' && (
        <div className="space-y-4">
          <h2 className="text-base font-bold text-navy-900">Dispute Arbitration Console</h2>
          {disputesList.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
              <ShieldCheck size={36} className="mx-auto text-emerald-500 mb-3" />
              <p className="font-semibold">No platform disputes active.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {disputesList.map((d) => (
                <div
                  key={d.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-navy-900 text-sm">{d.category}</span>
                      <span className={`px-2 py-0.2 rounded text-[10px] font-bold uppercase ${
                        d.status === 'OPEN' ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {d.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">"{d.description}"</p>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Filer: {d.creator_email} • Job: {d.job_title}
                    </div>
                    {d.resolution && (
                      <div className="mt-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
                        Resolution: {d.resolution}
                      </div>
                    )}
                  </div>

                  {d.status === 'OPEN' && (
                    <button
                      onClick={() => setSelectedDispute(d)}
                      className="px-4 py-2 rounded-xl bg-brand-blue hover:bg-blue-600 text-white text-xs font-bold shadow min-h-[44px] shrink-0"
                    >
                      Arbitrate & Resolve
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileCheck size={16} className="text-brand-blue" />
              <span className="text-xs font-bold text-slate-700 uppercase">Tamper-Evident Event Logs</span>
            </div>
            <select
              value={auditEventFilter}
              onChange={(e) => setAuditEventFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-brand-blue min-h-[44px]"
            >
              <option value="">All Events</option>
              <option value="USER_REGISTERED">USER_REGISTERED</option>
              <option value="JOB_CREATED">JOB_CREATED</option>
              <option value="OFFER_SENT">OFFER_SENT</option>
              <option value="OFFER_ACCEPTED">OFFER_ACCEPTED</option>
              <option value="JOB_STARTED">JOB_STARTED</option>
              <option value="JOB_COMPLETED">JOB_COMPLETED</option>
              <option value="PAYMENT_RECORDED">PAYMENT_RECORDED</option>
              <option value="RATING_SUBMITTED">RATING_SUBMITTED</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Event Type</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Changes / Details</th>
                    <th className="py-3 px-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition">
                      <td className="py-2.5 px-4 font-bold text-brand-blue">{log.event_type}</td>
                      <td className="py-2.5 px-4 text-slate-600">{log.user_email || log.user_id?.slice(0, 8)}</td>
                      <td className="py-2.5 px-4 text-slate-700 truncate max-w-xs font-sans">
                        {JSON.stringify(log.changes)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-400">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Dispute Resolution Modal */}
      {selectedDispute && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="font-bold text-base text-navy-900 mb-2">
              Arbitrate Dispute: {selectedDispute.category}
            </h3>
            <p className="text-xs text-slate-600 mb-4 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              "{selectedDispute.description}"
            </p>

            <form onSubmit={handleResolveDisputeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Official Resolution Findings & Settlement
                </label>
                <textarea
                  rows={3}
                  required
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                  placeholder="e.g. Verified with employer; full demo payment confirmed and issued to worker account."
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-blue focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDispute(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 font-semibold text-xs text-slate-700 hover:bg-slate-50 min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow min-h-[44px]"
                >
                  Issue Resolution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
