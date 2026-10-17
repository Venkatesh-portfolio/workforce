import { AlertCircle, Star, X } from 'lucide-react';
import React, { useState } from 'react';
import { api } from '../api';

interface RatingModalProps {
  bookingId: string;
  rateeId: string;
  rateeName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const RatingModal: React.FC<RatingModalProps> = ({
  bookingId,
  rateeId,
  rateeName,
  onClose,
  onSuccess,
}) => {
  const [score, setScore] = useState<number>(5);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.submitRating({
        booking_id: bookingId,
        ratee_id: rateeId,
        score,
        feedback,
      });
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Failed to submit rating.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-bold text-base text-navy-900">
            Rate Experience with {rateeName}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs flex items-center gap-2 border border-red-200">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="text-center py-2">
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              Select Score (1 to 5 Stars)
            </label>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setScore(star)}
                  className="p-2 transition hover:scale-110 min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <Star
                    size={32}
                    className={
                      star <= score
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-200'
                    }
                  />
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-slate-700 mt-1 block">
              {score === 5 && 'Outstanding Performance'}
              {score === 4 && 'Very Good & Punctual'}
              {score === 3 && 'Average Satisfactory Work'}
              {score === 2 && 'Below Expectations'}
              {score === 1 && 'Unsatisfactory'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Feedback Comments
            </label>
            <textarea
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Provide constructive feedback regarding work punctuality, quality, or cooperation..."
              className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-blue focus:outline-none"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 font-semibold text-xs text-slate-700 hover:bg-slate-50 min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-600 font-bold text-xs text-white shadow min-h-[44px]"
            >
              {loading ? 'Submitting...' : 'Submit Rating'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
