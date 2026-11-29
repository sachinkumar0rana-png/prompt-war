import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  FilePlus2,
  Globe,
  KeyRound,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { runZeroTrustHRCrossCheck } from '../services/aiVerificationService';
import { HRCrossCheckResponse, HRProfile, Offer } from '../types';
import { formatINR, formatShortDate, normalizeString } from '../utils/formatters';
import { OfferStatusPill, TrustScoreBadge, VerificationBadge } from './StatusBadge';

interface HRPortalProps {
  hrProfile: HRProfile;
  offers: Offer[];
  onInspectOffer: (offer: Offer) => void;
  onIssueOffer: (input: {
    candidateEmail: string;
    candidateName?: string;
    role: string;
    totalCtc: number;
    fixedPay: number;
    variablePay: number;
    expiryDate: string;
  }) => Promise<{ ok: true; offer: Offer } | { ok: false; duplicateOfferId: string; reason: string }>;
  onVerifyOffer: (offerId: string) => void;
  onRejectOffer: (offerId: string, reason: string) => void;
}

export const HRPortal: React.FC<HRPortalProps> = ({
  hrProfile,
  offers,
  onInspectOffer,
  onIssueOffer,
  onVerifyOffer,
  onRejectOffer,
}) => {
  // Issue Offer Form state
  const [candidateEmail, setCandidateEmail] = useState('aarav.sharma@college.edu');
  const [role, setRole] = useState('Product Engineer');
  const [fixedPay, setFixedPay] = useState('1700000');
  const [variablePay, setVariablePay] = useState('300000');
  const [totalCtc, setTotalCtc] = useState('2000000');
  const [expiryDate, setExpiryDate] = useState('2026-12-28');
  const [isIssuing, setIsIssuing] = useState(false);
  const [issueDupError, setIssueDupError] = useState<{ offerId: string; reason: string } | null>(
    null
  );

  // Rejection reason state
  const [rejectingOfferId, setRejectingOfferId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Zero-Trust Cross-Check Tool state
  const [searchEmail, setSearchEmail] = useState('aarav.sharma@college.edu');
  const [activeQuery, setActiveQuery] = useState('aarav.sharma@college.edu');
  const [crossCheckResponse, setCrossCheckResponse] = useState<HRCrossCheckResponse | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [showNetworkInspector, setShowNetworkInspector] = useState(false);

  const pendingQueue = offers.filter((o) => o.verificationStatus === 'Pending Verification');

  useEffect(() => {
    let active = true;
    if (!activeQuery.trim()) {
      setCrossCheckResponse(null);
      return;
    }
    setIsChecking(true);
    runZeroTrustHRCrossCheck({
      candidateEmail: activeQuery,
      offers,
      hrProfile,
    })
      .then((res) => {
        if (active) setCrossCheckResponse(res);
      })
      .finally(() => {
        if (active) setIsChecking(false);
      });
    return () => {
      active = false;
    };
  }, [activeQuery, offers, hrProfile]);

  const handleFixedOrVarChange = (nextFixed: string, nextVar: string) => {
    setFixedPay(nextFixed);
    setVariablePay(nextVar);
    const sum = (Number(nextFixed) || 0) + (Number(nextVar) || 0);
    if (sum > 0) setTotalCtc(String(sum));
  };

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssueDupError(null);
    setIsIssuing(true);
    try {
      const res = await onIssueOffer({
        candidateEmail,
        role,
        totalCtc: Number(totalCtc) || 0,
        fixedPay: Number(fixedPay) || 0,
        variablePay: Number(variablePay) || 0,
        expiryDate,
      });
      if (!res.ok) {
        setIssueDupError({ offerId: res.duplicateOfferId, reason: res.reason });
      }
    } finally {
      setIsIssuing(false);
    }
  };

  const handleCrossCheckSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(searchEmail.trim());
  };

  return (
    <div className="space-y-6">
      {/* Organization Verification Banner */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#0F172A] via-[#131F36] to-[#0B1220] p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 ring-1 ring-emerald-400/40">
              <Building2 className="h-7 w-7 text-[#10B981]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold">{hrProfile.company}</h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#10B981]" />
                  {hrProfile.organizationStatus}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-300">
                Logged in as <span className="font-semibold text-white">{hrProfile.name}</span> —{' '}
                {hrProfile.title} ({hrProfile.email})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 backdrop-blur-sm">
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <Globe className="h-3.5 w-3.5 text-emerald-400" />
                Corporate Domain
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-emerald-300">
                @{hrProfile.domain} (DKIM Verified)
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 backdrop-blur-sm">
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <KeyRound className="h-3.5 w-3.5 text-sky-400" />
                Digital Signature ID
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-white">
                {hrProfile.digitalSignatureId}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* HERO FEATURE: Zero-Trust Consent-Based Candidate Cross-Check Tool */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-sm backdrop-blur-md">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                Zero-Trust Hero Feature
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Consent-Based Candidate Cross-Check Tool
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Queries{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                POST /api/hr-crosscheck
              </code>{' '}
              — server strips &amp; redacts compensation fields whenever candidate consent is locked.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400">Quick test:</span>
              {['aarav.sharma@college.edu', 'sneha.verma@college.edu'].map((email) => (
                <button
                  key={email}
                  type="button"
                  onClick={() => {
                    setSearchEmail(email);
                    setActiveQuery(email);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    normalizeString(activeQuery) === email
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {email}
                </button>
              ))}
            </div>

            {/* Zero-Trust Network Inspector Toggle */}
            <button
              type="button"
              onClick={() => setShowNetworkInspector((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                showNetworkInspector
                  ? 'border-emerald-500 bg-[#0F172A] text-emerald-300 shadow-sm'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              Zero-Trust Network Inspector
            </button>
          </div>
        </div>

        <form onSubmit={handleCrossCheckSearch} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              required
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              placeholder="Enter candidate college or personal email..."
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isChecking}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            {isChecking ? 'Checking...' : 'Run Cross-Check'}
          </button>
        </form>

        {crossCheckResponse && (
          <div className="mt-5 space-y-4">
            {/* Active Offer Indicator */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    crossCheckResponse.totalVerifiedCount > 0
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Active Offer Indicator for{' '}
                    <span className="font-semibold text-slate-800">
                      {crossCheckResponse.candidateEmail}
                    </span>
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    Holds {crossCheckResponse.totalVerifiedCount} Verified Offer(s)
                    {crossCheckResponse.totalActiveCount > crossCheckResponse.totalVerifiedCount &&
                      ` (+${crossCheckResponse.totalActiveCount - crossCheckResponse.totalVerifiedCount} Pending)`}
                    {crossCheckResponse.redactedCount > 0 &&
                      ` • ${crossCheckResponse.redactedCount} Privacy-Redacted`}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  crossCheckResponse.totalVerifiedCount > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {crossCheckResponse.totalVerifiedCount > 0
                  ? 'YES — Verified Offers Found'
                  : 'NO Verified Offers'}
              </span>
            </div>

            {/* Zero-Trust Network Inspector Drawer */}
            {showNetworkInspector && (
              <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120] text-slate-200 shadow-inner">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-emerald-400" />
                    <span className="font-mono text-xs font-bold text-white">
                      POST /api/hr-crosscheck — Raw Network Payload
                    </span>
                  </div>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    {crossCheckResponse.zeroTrustPolicy} ({crossCheckResponse.executionMode})
                  </span>
                </div>
                <pre className="max-h-72 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
                  {JSON.stringify(crossCheckResponse, null, 2)}
                </pre>
              </div>
            )}

            {/* Consent-Gated Compensation Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Offer ID</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Total CTC</th>
                    <th className="px-4 py-3">Fixed / Variable</th>
                    <th className="px-4 py-3">Verification &amp; Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {crossCheckResponse.offers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                        No active non-rejected offers recorded for {crossCheckResponse.candidateEmail}.
                      </td>
                    </tr>
                  ) : (
                    crossCheckResponse.offers.map((row) => {
                      const originalOffer = offers.find((o) => o.id === row.id);
                      if (!row.consentShared) {
                        return (
                          <tr key={row.id} className="bg-amber-50/40">
                            <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-500">
                              <button
                                type="button"
                                onClick={() => originalOffer && onInspectOffer(originalOffer)}
                                className="rounded bg-slate-200 px-2 py-0.5 text-slate-700 hover:bg-slate-300"
                              >
                                {row.id}
                              </button>
                            </td>
                            <td colSpan={4} className="px-4 py-3.5">
                              <div className="flex items-center gap-2.5 text-xs font-semibold text-amber-900">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-[#F59E0B]">
                                  <Lock className="h-4 w-4" />
                                </span>
                                <div>
                                  <span className="block">
                                    Verified Offer Held — Compensation details protected by Candidate Privacy Consent.
                                  </span>
                                  <span className="mt-0.5 inline-block font-mono text-[11px] text-amber-700">
                                    Server payload: {String(row.totalCtc)}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <VerificationBadge status={row.verificationStatus} />
                                <OfferStatusPill status={row.offerStatus} />
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={row.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => originalOffer && onInspectOffer(originalOffer)}
                              className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white hover:bg-slate-700"
                            >
                              {row.id}
                            </button>
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-900">
                            <div className="flex items-center gap-1.5">
                              <Eye className="h-3.5 w-3.5 text-[#10B981]" />
                              {row.company}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-slate-700">{row.role}</td>
                          <td className="px-4 py-3.5 font-bold text-slate-900">
                            {typeof row.totalCtc === 'number' ? formatINR(row.totalCtc) : row.totalCtc}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600">
                            <span className="font-semibold text-emerald-700">
                              {typeof row.fixedPay === 'number'
                                ? formatINR(row.fixedPay)
                                : row.fixedPay}
                            </span>{' '}
                            /{' '}
                            {typeof row.variablePay === 'number'
                              ? formatINR(row.variablePay)
                              : row.variablePay}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <VerificationBadge status={row.verificationStatus} />
                              <OfferStatusPill status={row.offerStatus} />
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Two-Column Lower Section: Issue Offer Form + Verification Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Issue Official Verified Offer Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Issue Official Verified Offer</h2>
              <p className="text-xs text-slate-500">
                HMAC-SHA256 signed by {hrProfile.company} ({hrProfile.digitalSignatureId})
              </p>
            </div>
          </div>

          {issueDupError && (
            <div className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800">
              <div className="flex items-start gap-2">
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                <div>
                  <p className="font-bold">Duplicate Offer Blocked ({issueDupError.offerId})</p>
                  <p className="mt-0.5">{issueDupError.reason}</p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleIssueSubmit} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-700">Candidate Email</label>
              <input
                type="email"
                required
                value={candidateEmail}
                onChange={(e) => setCandidateEmail(e.target.value)}
                placeholder="student@college.edu"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Role / Designation</label>
              <input
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., SDE-1 (Payments Core)"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Fixed Pay (INR)</label>
                <input
                  type="number"
                  required
                  min={100000}
                  value={fixedPay}
                  onChange={(e) => handleFixedOrVarChange(e.target.value, variablePay)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Variable Pay (INR)</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={variablePay}
                  onChange={(e) => handleFixedOrVarChange(fixedPay, e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Total CTC (INR)</label>
                <input
                  type="number"
                  required
                  min={100000}
                  value={totalCtc}
                  onChange={(e) => setTotalCtc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Expiry Date</label>
                <input
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isIssuing}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {isIssuing ? 'Signing & Issuing...' : 'Issue & Cryptographically Sign Offer'}
            </button>
          </form>
        </div>

        {/* Offer Verification Queue */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#F59E0B]">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Offer Verification Queue</h2>
                <p className="text-xs text-slate-500">
                  Candidate-uploaded offers awaiting HR signature &amp; validation
                </p>
              </div>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
              {pendingQueue.length} Pending
            </span>
          </div>

          {pendingQueue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-[#10B981]" />
              <p className="mt-2 text-sm font-semibold text-slate-800">Verification Queue Clear</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload a new offer letter in Candidate View to test live verification here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingQueue.map((offer) => (
                <div
                  key={offer.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-slate-300"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectOffer(offer)}
                          className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white hover:bg-slate-700"
                        >
                          {offer.id}
                        </button>
                        <TrustScoreBadge score={offer.aiTrustScore} />
                        <span className="text-xs text-slate-500">
                          Uploaded {formatShortDate(offer.issuedDate)}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-slate-900">
                        {offer.company} — {offer.role}
                      </h3>
                      <p className="text-xs text-slate-600">
                        Candidate: <span className="font-semibold">{offer.candidateName}</span> (
                        {offer.candidateEmail})
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-slate-500">Extracted CTC</p>
                      <p className="text-base font-bold text-slate-900">
                        {formatINR(offer.totalCtc)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Fixed {formatINR(offer.fixedPay)} • Var {formatINR(offer.variablePay)}
                      </p>
                    </div>
                  </div>

                  {/* AI Signal Summary */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {offer.aiFlags.map((flag, idx) => (
                      <span
                        key={`${flag.label}-${idx}`}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          flag.type === 'positive'
                            ? 'bg-emerald-100 text-emerald-800'
                            : flag.type === 'warning'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {flag.type === 'danger' ? (
                          <ShieldAlert className="h-3 w-3" />
                        ) : flag.type === 'warning' ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {flag.label}
                      </span>
                    ))}
                  </div>

                  {rejectingOfferId === offer.id ? (
                    <div className="mt-4 space-y-2 rounded-lg border border-red-200 bg-white p-3">
                      <label className="text-xs font-semibold text-red-800">
                        Rejection Reason (Recorded in Public Audit Trail):
                      </label>
                      <input
                        type="text"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g., CTC mismatch with official HR ledger / invalid signatory"
                        className="w-full rounded-lg border border-red-300 px-3 py-1.5 text-xs focus:border-red-600 focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingOfferId(null);
                            setRejectionReason('');
                          }}
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRejectOffer(offer.id, rejectionReason);
                            setRejectingOfferId(null);
                            setRejectionReason('');
                          }}
                          className="rounded-lg bg-[#EF4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
                        >
                          Confirm Rejection
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingOfferId(offer.id);
                          setRejectionReason('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject as Invalid
                      </button>
                      <button
                        type="button"
                        onClick={() => onVerifyOffer(offer.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-600"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verify &amp; Sign Offer
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
