import { AlertTriangle, CheckCircle, Clock, ShieldCheck, XCircle } from 'lucide-react';
import React from 'react';

interface TrustBadgeProps {
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'NOT_VERIFIED' | string;
  phoneBadge?: string;
  completedJobs?: number;
  averageRating?: number;
  totalRatings?: number;
}

export const TrustBadge: React.FC<TrustBadgeProps> = ({
  verificationStatus,
  phoneBadge = 'TESTING VERIFICATION',
  completedJobs,
  averageRating,
  totalRatings,
}) => {
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 text-xs">
      {/* Platform Profile Verification */}
      {verificationStatus === 'VERIFIED' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
          <ShieldCheck size={13} className="text-emerald-600" />
          Verified Account
        </span>
      )}

      {verificationStatus === 'PENDING' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800 border border-amber-300">
          <Clock size={13} className="text-amber-600" />
          Verification Pending
        </span>
      )}

      {verificationStatus === 'NOT_VERIFIED' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600 border border-slate-200">
          Unverified Profile
        </span>
      )}

      {/* Phone verification badge: clearly labeled TESTING VERIFICATION */}
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-blue-50 text-blue-700 border border-blue-200">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
        {phoneBadge}
      </span>

      {/* Completed Jobs Count */}
      {completedJobs != null && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-700 border border-slate-200">
          {completedJobs} completed job{completedJobs === 1 ? '' : 's'}
        </span>
      )}

      {/* Rating */}
      {averageRating != null && averageRating > 0 && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200">
          ★ {averageRating.toFixed(1)} {totalRatings ? `(${totalRatings})` : ''}
        </span>
      )}
    </div>
  );
};
