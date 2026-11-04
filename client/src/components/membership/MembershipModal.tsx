import {
  Award,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  ShieldCheck,
  Sparkles,
  X,
  Zap
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../../api';

interface MembershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const MembershipModal: React.FC<MembershipModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [membership, setMembership] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setError(null);
      setSuccess(null);
      api
        .getMembership()
        .then((res) => setMembership(res))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleUpgrade = async () => {
    setProcessing(true);
    setError(null);
    try {
      // 1. Create order on backend
      const order = await api.createMembershipOrder();

      // 2. Simulate test payment callback with unique reference
      const paymentRef = `DEMO-TEST-REF-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

      // 3. Verify on backend
      const updated = await api.verifyMembershipPayment({
        orderId: order.orderId,
        paymentReference: paymentRef,
      });

      setMembership(updated);
      setSuccess('DEMO MODE: Pro membership activated for testing only. No real payment was taken.');
      if (onSuccess) setTimeout(onSuccess, 1500);
    } catch (err: any) {
      setError(err.message || 'Membership upgrade failed.');
    } finally {
      setProcessing(false);
    }
  };

  const isPro = membership?.tier === 'PRO_EMPLOYER';

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-navy-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 flex items-center justify-center shadow">
              <Crown size={22} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">WORKFORCE Memberships</h2>
              <p className="text-[11px] text-amber-200">
                Transparent Plans • Test Sandbox Payments
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-navy-800 transition"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4 bg-slate-50 flex-1">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-bold">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {/* Current Tier Badge */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase">Your Current Tier</span>
              <div className="text-base font-bold text-navy-900">
                {isPro ? 'Pro Employer (Verified Pro)' : 'Free Employer (Standard)'}
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-black uppercase ${
                isPro
                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                  : 'bg-blue-100 text-blue-800 border border-blue-300'
              }`}
            >
              {isPro ? 'PRO TIER' : 'FREE TIER'}
            </span>
          </div>

          {/* Plan Comparison Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-900 to-indigo-950 text-white shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold uppercase text-amber-300 tracking-wider">
                  Recommended For Active Businesses
                </div>
                <h3 className="text-xl font-bold mt-0.5">Pro Employer Plan</h3>
              </div>
              <div className="text-right">
                <div className="text-2xl font-black text-white">₹999</div>
                <div className="text-[11px] text-blue-200">per 30 days</div>
              </div>
            </div>

            <div className="space-y-2 text-xs text-blue-100">
              <div className="flex items-center gap-2">
                <Check size={16} className="text-emerald-400 shrink-0" />
                <span>Unlimited concurrent job postings (vs 3 in Free)</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={16} className="text-emerald-400 shrink-0" />
                <span>Automated Cancellation Recovery with top candidate dispatch</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={16} className="text-emerald-400 shrink-0" />
                <span>Priority placement in worker discovery feed</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={16} className="text-emerald-400 shrink-0" />
                <span>Telephony outreach voice broadcast alerts to registered workers</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-blue-950/60 border border-blue-800 text-[11px] text-blue-200">
              <div className="font-bold text-amber-300 mb-0.5">Test Payment Sandbox Mode</div>
              No real bank card or UPI is charged. This processes an authorized test payment order on our backend.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-xs text-slate-700 transition min-h-[44px]"
          >
            Close
          </button>

          {!isPro ? (
            <button
              type="button"
              onClick={handleUpgrade}
              disabled={processing}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 font-bold text-xs text-white shadow-md transition flex items-center gap-2 disabled:opacity-50 min-h-[44px]"
            >
              <Zap size={14} />
              {processing ? 'Processing Sandbox Order...' : 'Activate Pro Employer (Test ₹999)'}
            </button>
          ) : (
            <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 size={16} />
              <span>Active Pro Membership</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
