import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { BlacklistStatus, OfferStatus, VerificationStatus } from '../types';

export const VerificationBadge: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  switch (status) {
    case 'Verified':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
          Verified
        </span>
      );
    case 'Pending Verification':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
          Pending Verification
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-600/20">
          <XCircle className="h-3.5 w-3.5 text-[#EF4444]" />
          Rejected
        </span>
      );
    case 'Expired':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-500/20">
          <AlertTriangle className="h-3.5 w-3.5 text-slate-500" />
          Expired
        </span>
      );
  }
};

export const OfferStatusPill: React.FC<{ status: OfferStatus }> = ({ status }) => {
  const styles: Record<OfferStatus, string> = {
    Offered: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    Accepted: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    Joined: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    Declined: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    Withdrawn: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${styles[status]}`}
    >
      {status}
    </span>
  );
};

export const BlacklistStatusBadge: React.FC<{ status: BlacklistStatus }> = ({ status }) => {
  switch (status) {
    case 'Blacklisted':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-600/20">
          <ShieldAlert className="h-3.5 w-3.5 text-[#EF4444]" />
          Blacklisted
        </span>
      );
    case 'Under Investigation':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
          Under Investigation
        </span>
      );
    case 'Appealed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
          <AlertTriangle className="h-3.5 w-3.5 text-indigo-600" />
          Appealed
        </span>
      );
    case 'Cleared':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
          Cleared
        </span>
      );
  }
};

export const TrustScoreBadge: React.FC<{ score: number }> = ({ score }) => {
  const colorClass =
    score >= 85
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
      : score >= 55
        ? 'bg-amber-50 text-amber-700 ring-amber-600/20'
        : 'bg-red-50 text-red-700 ring-red-600/20';

  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${colorClass}`}>
      AI Trust: {score}%
    </span>
  );
};
