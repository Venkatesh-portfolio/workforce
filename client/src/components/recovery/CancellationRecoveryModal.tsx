import {
  AlertCircle,
  Check,
  CheckCircle2,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Users,
  X
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../../api';

interface CancellationRecoveryModalProps {
  bookingId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onOffersDispatched?: () => void;
}

export const CancellationRecoveryModal: React.FC<CancellationRecoveryModalProps> = ({
  bookingId,
  isOpen,
  onClose,
  onSuccess,
  onOffersDispatched,
}) => {
  const [data, setData] = useState<any | null>(null);
  const [selectedWorkers, setSelectedWorkers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispatching, setDispatching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && bookingId) {
      setLoading(true);
      setError(null);
      setSuccess(null);
      setSelectedWorkers([]);
      api
        .getRecoveryReplacements(bookingId)
        .then((res) => {
          setData(res);
          // Auto-select top candidate
          if (res.recommendedWorkers && res.recommendedWorkers.length > 0) {
            setSelectedWorkers([res.recommendedWorkers[0].worker_id]);
          }
        })
        .catch((err) => {
          setError(err.message || 'Failed to load replacement candidates.');
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isOpen, bookingId]);

  if (!isOpen) return null;

  const toggleWorker = (id: string) => {
    if (selectedWorkers.includes(id)) {
      setSelectedWorkers(selectedWorkers.filter((wId) => wId !== id));
    } else {
      setSelectedWorkers([...selectedWorkers, id]);
    }
  };

  const handleDispatch = async () => {
    if (selectedWorkers.length === 0) {
      setError('Please select at least one replacement worker.');
      return;
    }

    setDispatching(true);
    setError(null);
    try {
      const res = await api.dispatchReplacements(bookingId, selectedWorkers);
      setSuccess(`Dispatched priority offers to ${res.offersDispatched} replacement workers!`);
      if (onSuccess) setTimeout(onSuccess, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch replacement offers.');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-navy-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 flex items-center justify-center shadow">
              <RefreshCw size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">Cancellation Recovery Assistant</h2>
              <p className="text-[11px] text-amber-200">
                AI Replacement Matcher • Fill Vacancy Instantly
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

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 bg-slate-50 flex-1">
          {loading && (
            <div className="text-center py-12 text-slate-500 font-semibold text-sm">
              Analyzing available workers with matching skills & proximity...
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-bold">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {data && (
            <>
              {/* Vacancy Summary */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase">Affected Job</span>
                  <div className="text-sm font-bold text-navy-900">{data.job.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Date: {data.job.date} • Wage: ₹{data.job.wage}
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2.5 py-1 rounded-full text-xs font-extrabold uppercase bg-amber-100 text-amber-800 border border-amber-300">
                    {data.vacancies} Vacancy
                  </span>
                </div>
              </div>

              {/* Recommended Candidates */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                  <Sparkles size={14} className="text-brand-blue" />
                  Top Recommended Replacements
                </div>

                {data.recommendedWorkers.length === 0 ? (
                  <div className="p-6 bg-white rounded-2xl border border-slate-200 text-center text-slate-500 text-xs font-medium">
                    No immediate available replacements found with schedule compatibility.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {data.recommendedWorkers.map((m: any) => {
                      const isSelected = selectedWorkers.includes(m.worker_id);
                      return (
                        <div
                          key={m.worker_id}
                          onClick={() => toggleWorker(m.worker_id)}
                          className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-blue-50 border-brand-blue shadow-sm ring-2 ring-blue-500/20'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              className="w-4 h-4 rounded text-brand-blue"
                            />
                            <div>
                              <div className="text-xs font-bold text-navy-900 flex items-center gap-2">
                                <span>{m.worker_name}</span>
                                <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded text-[10px] font-extrabold">
                                  {m.total_score}% MATCH
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {m.match_reasons.skills} • {m.match_reasons.location}
                              </div>
                            </div>
                          </div>

                          <div className="text-right text-xs font-bold text-slate-700">
                            Available Now
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-xs text-slate-700 transition min-h-[44px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDispatch}
            disabled={dispatching || selectedWorkers.length === 0}
            className="px-6 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-600 font-bold text-xs text-white shadow transition flex items-center gap-2 disabled:opacity-50 min-h-[44px]"
          >
            <Send size={14} />
            {dispatching
              ? 'Dispatching Offers...'
              : `Dispatch Offers to ${selectedWorkers.length} Worker${selectedWorkers.length > 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
};
