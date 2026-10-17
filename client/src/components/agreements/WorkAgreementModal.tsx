import {
  Check,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  MapPin,
  ShieldCheck,
  User,
  X
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { SpeakButton } from '../ui/SpeakButton';

interface WorkAgreementModalProps {
  bookingId: string;
  isOpen: boolean;
  onClose: () => void;
  isWorker?: boolean;
  onSigned?: () => void;
}

export const WorkAgreementModal: React.FC<WorkAgreementModalProps> = ({
  bookingId,
  isOpen,
  onClose,
  isWorker,
  onSigned,
}) => {
  const { user } = useAuth();
  const [agreement, setAgreement] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && bookingId) {
      setLoading(true);
      setError(null);
      api
        .getWorkAgreement(bookingId)
        .then((res) => {
          setAgreement(res);
        })
        .catch((err) => {
          setError(err.message || 'Work agreement not found.');
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isOpen, bookingId]);

  if (!isOpen) return null;

  const handleAcknowledge = async () => {
    if (!agreement) return;
    setSigning(true);
    setError(null);
    try {
      const updated = await api.acknowledgeAgreement(agreement.id);
      setAgreement(updated);
      setSuccess('Work agreement acknowledged and digitally signed!');
      if (onSigned) onSigned();
    } catch (err: any) {
      setError(err.message || 'Failed to acknowledge agreement.');
    } finally {
      setSigning(false);
    }
  };

  const agreementTextToSpeak = agreement
    ? `Work Agreement for ${agreement.job_title}. Agreed wage is ${agreement.agreed_wage} rupees per ${agreement.payment_frequency.toLowerCase()}. Date: ${agreement.agreed_date}, from ${agreement.start_time?.slice(0, 5)} to ${agreement.end_time?.slice(0, 5)} in ${agreement.location_name}. Responsibilities: ${agreement.responsibilities}.`
    : '';

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-navy-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 flex items-center justify-center shadow">
              <FileCheck size={22} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">Official Work Agreement</h2>
              <p className="text-[11px] text-emerald-200">
                Binding Terms & Conditions • WORKFORCE Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {agreement && (
              <SpeakButton text={agreementTextToSpeak} size="sm" label="Read Agreement" />
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-navy-800 transition"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 bg-slate-50 flex-1">
          {loading && (
            <div className="text-center py-12 text-slate-500 font-semibold text-sm">
              Loading work agreement details...
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {success && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-bold">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {agreement && (
            <>
              {/* Status Banner */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase">Agreement Status</span>
                  <div className="text-base font-bold text-navy-900">{agreement.job_title}</div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                  {agreement.status}
                </span>
              </div>

              {/* Terms Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
                  <div className="text-xs font-bold text-slate-500 uppercase">Agreed Compensation</div>
                  <div className="text-xl font-black text-emerald-700">
                    ₹{agreement.agreed_wage}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      / {agreement.payment_frequency.toLowerCase()}
                    </span>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
                  <div className="text-xs font-bold text-slate-500 uppercase">Work Schedule</div>
                  <div className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                    <Clock size={16} className="text-brand-blue" />
                    <span>
                      {agreement.agreed_date} ({agreement.start_time?.slice(0, 5)} - {agreement.end_time?.slice(0, 5)})
                    </span>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
                  <div className="text-xs font-bold text-slate-500 uppercase">Location & Site</div>
                  <div className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                    <MapPin size={16} className="text-brand-blue" />
                    <span>{agreement.location_name}</span>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
                  <div className="text-xs font-bold text-slate-500 uppercase">Employer & Worker</div>
                  <div className="text-xs text-slate-700 font-semibold">
                    Employer: {agreement.employer_name}
                  </div>
                  <div className="text-xs text-slate-700 font-semibold">
                    Worker: {agreement.worker_name}
                  </div>
                </div>
              </div>

              {/* Agreed Responsibilities */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                <div className="text-xs font-bold text-slate-500 uppercase">
                  Agreed Responsibilities & Conditions
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {agreement.responsibilities}
                </p>
              </div>

              {/* Confirmation Signatures */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-500">Employer Confirmation</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {agreement.employer_confirmed
                        ? `Confirmed on ${new Date(agreement.employer_confirmed_at).toLocaleDateString()}`
                        : 'Pending'}
                    </div>
                  </div>
                  {agreement.employer_confirmed && (
                    <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <Check size={18} />
                    </span>
                  )}
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-500">Worker Confirmation</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {agreement.worker_confirmed
                        ? `Signed on ${new Date(agreement.worker_confirmed_at).toLocaleDateString()}`
                        : 'Awaiting signature'}
                    </div>
                  </div>
                  {agreement.worker_confirmed && (
                    <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <Check size={18} />
                    </span>
                  )}
                </div>
              </div>

              {/* Worker Sign Action */}
              {user?.role === 'WORKER' && !agreement.worker_confirmed && (
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-3">
                  <div className="text-xs font-bold text-blue-900">
                    Please review the terms above and confirm your acceptance.
                  </div>
                  <button
                    type="button"
                    onClick={handleAcknowledge}
                    disabled={signing}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow transition flex items-center justify-center gap-2 min-h-[44px]"
                  >
                    <Check size={16} />
                    {signing ? 'Signing Agreement...' : 'Digitally Sign & Acknowledge Agreement'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 font-bold text-xs text-slate-800 transition min-h-[44px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
