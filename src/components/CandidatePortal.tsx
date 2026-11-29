import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  GraduationCap,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { SAMPLE_LEGIT_OFFER_TEXT, SAMPLE_SUSPICIOUS_OFFER_TEXT } from '../data/seedData';
import {
  AIExtractionResult,
  analyzeOfferLetter,
  readUploadedOfferFile,
} from '../services/aiVerificationService';
import { BlacklistEntry, CandidateProfile, Offer, OfferStatus } from '../types';
import { formatINR, formatShortDate } from '../utils/formatters';
import { OfferStatusPill, TrustScoreBadge, VerificationBadge } from './StatusBadge';

interface CandidatePortalProps {
  candidate: CandidateProfile;
  offers: Offer[];
  allOffers: Offer[];
  blacklist: BlacklistEntry[];
  geminiApiKey: string;
  onInspectOffer: (offer: Offer) => void;
  onUpdateStatus: (offerId: string, status: OfferStatus) => void;
  onToggleConsent: (offerId: string) => void;
  onSubmitUploadedOffer: (input: {
    offerId: string;
    company: string;
    companyDomain: string;
    role: string;
    totalCtc: number;
    fixedPay: number;
    variablePay: number;
    expiryDate: string;
    hash: string;
    hmacSignature?: string;
    aiTrustScore: number;
    aiFlags: AIExtractionResult['aiFlags'];
    consentShared: boolean;
    rawSnippet: string;
  }) => Promise<{ ok: true; offer: Offer } | { ok: false; duplicateOfferId: string; reason: string }>;
}

const OFFER_STATUS_OPTIONS: OfferStatus[] = ['Offered', 'Accepted', 'Declined', 'Withdrawn', 'Joined'];

const FORENSIC_PIPELINE_STEPS = [
  'Extracting Text',
  'Checking SHA-256 Hash',
  'Verifying HR Domain & Signatory',
  'Signing Credential',
];

export const CandidatePortal: React.FC<CandidatePortalProps> = ({
  candidate,
  offers,
  allOffers,
  blacklist,
  geminiApiKey,
  onInspectOffer,
  onUpdateStatus,
  onToggleConsent,
  onSubmitUploadedOffer,
}) => {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanStepIndex, setScanStepIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [extraction, setExtraction] = useState<AIExtractionResult | null>(null);
  const [consentOnUpload, setConsentOnUpload] = useState(true);
  const [duplicateAlert, setDuplicateAlert] = useState<{ offerId: string; reason: string } | null>(
    null
  );

  // Editable fields after AI extraction
  const [editCompany, setEditCompany] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editTotalCtc, setEditTotalCtc] = useState('');
  const [editFixedPay, setEditFixedPay] = useState('');
  const [editVariablePay, setEditVariablePay] = useState('');
  const [editExpiryDate, setEditExpiryDate] = useState('');

  useEffect(() => {
    if (!isUploadOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsUploadOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUploadOpen]);

  const verifiedCount = offers.filter((o) => o.verificationStatus === 'Verified').length;
  const publicConsentCount = offers.filter((o) => o.consentShared).length;
  const pendingCount = offers.filter((o) => o.verificationStatus === 'Pending Verification').length;

  const resetUploadModal = () => {
    setRawText('');
    setSelectedFileName('');
    setExtraction(null);
    setDuplicateAlert(null);
    setConsentOnUpload(true);
    setIsAnalyzing(false);
    setScanStepIndex(0);
    setIsSubmitting(false);
  };

  const handleOpenUpload = () => {
    resetUploadModal();
    setIsUploadOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setDuplicateAlert(null);
    const extractedFileText = await readUploadedOfferFile(file);
    setRawText(extractedFileText);
  };

  const runAIAnalysis = async () => {
    if (!rawText.trim() && !selectedFileName) return;
    setIsAnalyzing(true);
    setExtraction(null);
    setDuplicateAlert(null);
    setScanStepIndex(0);

    const stepTimers = [
      window.setTimeout(() => setScanStepIndex(1), 220),
      window.setTimeout(() => setScanStepIndex(2), 450),
      window.setTimeout(() => setScanStepIndex(3), 700),
    ];

    try {
      const [result] = await Promise.all([
        analyzeOfferLetter({
          rawText,
          fileName: selectedFileName,
          candidateEmail: candidate.email,
          existingOfferIds: allOffers.map((o) => o.id),
          blacklist,
          geminiApiKey,
        }),
        new Promise((resolve) => setTimeout(resolve, 950)),
      ]);
      setExtraction(result);
      setEditCompany(result.company);
      setEditRole(result.role);
      setEditTotalCtc(String(result.totalCtc));
      setEditFixedPay(String(result.fixedPay));
      setEditVariablePay(String(result.variablePay));
      setEditExpiryDate(result.expiryDate);
    } finally {
      stepTimers.forEach((t) => window.clearTimeout(t));
      setIsAnalyzing(false);
    }
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraction) return;
    setIsSubmitting(true);
    try {
      const result = await onSubmitUploadedOffer({
        offerId: extraction.suggestedOfferId,
        company: editCompany.trim() || extraction.company,
        companyDomain: extraction.companyDomain,
        role: editRole.trim() || extraction.role,
        totalCtc: Number(editTotalCtc) || extraction.totalCtc,
        fixedPay: Number(editFixedPay) || extraction.fixedPay,
        variablePay: Number(editVariablePay) || extraction.variablePay,
        expiryDate: editExpiryDate || extraction.expiryDate,
        hash: extraction.documentHash,
        hmacSignature: extraction.hmacSignature,
        aiTrustScore: extraction.aiTrustScore,
        aiFlags: extraction.aiFlags,
        consentShared: consentOnUpload,
        rawSnippet: extraction.rawSnippet,
      });

      if (!result.ok) {
        setDuplicateAlert({ offerId: result.duplicateOfferId, reason: result.reason });
        return;
      }

      setIsUploadOpen(false);
      resetUploadModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Candidate Profile & Summary Header */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-sm backdrop-blur-md">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F172A] to-slate-700 text-lg font-bold text-white shadow-sm ring-1 ring-slate-900/10">
              {candidate.name
                .split(' ')
                .map((n) => n[0])
                .join('')}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">{candidate.name}</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
                  Verified Student Identity
                </span>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                <span>{candidate.email}</span>
                <span className="text-slate-300">•</span>
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="h-4 w-4 text-slate-400" />
                  {candidate.degree} • CGPA {candidate.cgpa}
                </span>
                <span className="text-slate-300">•</span>
                <span className="font-mono text-xs text-slate-500">Roll: {candidate.rollNumber}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenUpload}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F172A] to-slate-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-slate-800 hover:to-slate-700"
          >
            <Upload className="h-4 w-4 text-emerald-400" />
            Upload Offer Letter (AI OCR)
          </button>
        </div>

        {/* KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
            <p className="text-xs font-medium text-slate-500">Total Offers Held</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{offers.length}</p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
            <p className="text-xs font-medium text-emerald-700">Verified Offers</p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{verifiedCount}</p>
          </div>
          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3.5">
            <p className="text-xs font-medium text-amber-700">Pending HR Verification</p>
            <p className="mt-1 text-2xl font-bold text-amber-800">{pendingCount}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
            <p className="text-xs font-medium text-slate-500">Active Privacy Status</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Lock className="h-4 w-4 text-indigo-600" />
              {publicConsentCount} Public / {offers.length - publicConsentCount} Locked
            </p>
          </div>
        </div>
      </div>

      {/* My Offers Management Cards */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Recruitment Offers</h2>
            <p className="text-xs text-slate-500">
              Click any Offer ID to verify its HMAC-SHA256 signature certificate &amp; audit trail.
            </p>
          </div>
        </div>

        {offers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              No offers found for {candidate.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Upload an offer letter using AI Forensic OCR or issue an official offer from HR Portal.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white/95 p-5 shadow-sm backdrop-blur-sm transition hover:shadow-md ${
                  offer.verificationStatus === 'Rejected'
                    ? 'border-red-200 ring-1 ring-red-100'
                    : 'border-slate-200/90'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectOffer(offer)}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white transition hover:bg-slate-700"
                          title="Open Offer Verification Certificate & Audit Trail"
                        >
                          {offer.id}
                        </button>
                        <VerificationBadge status={offer.verificationStatus} />
                        <TrustScoreBadge score={offer.aiTrustScore} />
                      </div>
                      <h3 className="mt-2.5 flex items-center gap-2 text-base font-bold text-slate-900">
                        <Building2 className="h-4 w-4 text-slate-400" />
                        {offer.company}
                        <span className="text-sm font-medium text-slate-500">— {offer.role}</span>
                      </h3>
                    </div>

                    <OfferStatusPill status={offer.offerStatus} />
                  </div>

                  {/* Compensation Row */}
                  <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50/90 p-3.5">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        Total CTC
                      </p>
                      <p className="mt-0.5 text-base font-bold text-slate-900">
                        {formatINR(offer.totalCtc)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        Fixed Pay
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-emerald-700">
                        {formatINR(offer.fixedPay)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        Variable
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-700">
                        {formatINR(offer.variablePay)}
                      </p>
                    </div>
                  </div>

                  {offer.rejectionReason && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                      <span>{offer.rejectionReason}</span>
                    </div>
                  )}
                </div>

                {/* Controls Footer */}
                <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`status-${offer.id}`}
                        className="text-xs font-semibold text-slate-600"
                      >
                        Offer Status:
                      </label>
                      <select
                        id={`status-${offer.id}`}
                        value={offer.offerStatus}
                        onChange={(e) => onUpdateStatus(offer.id, e.target.value as OfferStatus)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-slate-900 focus:outline-none"
                      >
                        {OFFER_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-[11px] text-slate-500">
                      Issued {formatShortDate(offer.issuedDate)} • Expires {offer.expiryDate}
                    </div>
                  </div>

                  {/* Consent Control Switch */}
                  <div
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                      offer.consentShared
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-amber-200 bg-amber-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {offer.consentShared ? (
                        <Eye className="h-4 w-4 shrink-0 text-[#10B981]" />
                      ) : (
                        <EyeOff className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          Allow Recruiting HRs to view this offer&apos;s CTC details
                        </p>
                        <p className="text-[11px] font-medium">
                          {offer.consentShared ? (
                            <span className="text-emerald-700">
                              Public to HRs (Visible on Cross-Check)
                            </span>
                          ) : (
                            <span className="text-amber-700">
                              CTC Hidden / Private (Server-Redacted on /api/hr-crosscheck)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={offer.consentShared}
                      onClick={() => onToggleConsent(offer.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        offer.consentShared ? 'bg-[#10B981]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          offer.consentShared ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Offer Letter Upload & Smart OCR Modal */}
      {isUploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={() => setIsUploadOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="AI Offer Letter Upload and Forensic OCR"
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-[#0F172A] to-slate-800 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold">AI Offer Letter Upload &amp; Forensic OCR</h3>
                  <p className="text-xs text-slate-300">
                    Server-side extraction, SHA-256 hash &amp; HMAC-SHA256 credential signing
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                aria-label="Close upload modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              {/* Duplicate Offer Alert */}
              {duplicateAlert && (
                <div className="rounded-xl border-2 border-red-500 bg-red-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertOctagon className="mt-0.5 h-6 w-6 shrink-0 text-[#EF4444]" />
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-red-900">
                        Duplicate Offer Alert — Submission Blocked
                      </h4>
                      <p className="mt-1 text-xs text-red-800">{duplicateAlert.reason}</p>
                      <button
                        type="button"
                        onClick={() => {
                          const existing = allOffers.find((o) => o.id === duplicateAlert.offerId);
                          if (existing) {
                            setIsUploadOpen(false);
                            onInspectOffer(existing);
                          }
                        }}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#EF4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
                      >
                        Inspect Existing Offer {duplicateAlert.offerId}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Upload File or Paste Text */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    1. Upload PDF / Image or Paste Offer Letter Text
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRawText(SAMPLE_LEGIT_OFFER_TEXT);
                        setSelectedFileName('Swiggy_SDE1_Offer_2026.pdf');
                        setExtraction(null);
                        setDuplicateAlert(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Load Sample Offer Letter Text
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRawText(SAMPLE_SUSPICIOUS_OFFER_TEXT);
                        setSelectedFileName('Apex_Cloud_Offer.pdf');
                        setExtraction(null);
                        setDuplicateAlert(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-600/20 hover:bg-red-100"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Load Suspicious Sample
                    </button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 transition hover:border-slate-400 hover:bg-slate-100">
                  <FileUp className="h-5 w-5 text-slate-500" />
                  <span className="text-xs font-medium text-slate-700">
                    {selectedFileName
                      ? `Selected: ${selectedFileName}`
                      : 'Click to upload PDF, PNG, JPG, or TXT offer letter'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,image/*,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={5}
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    setDuplicateAlert(null);
                  }}
                  placeholder="Paste raw offer letter text here (Company, Role, Total CTC, Fixed, Variable)..."
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
                />

                <button
                  type="button"
                  disabled={isAnalyzing || (!rawText.trim() && !selectedFileName)}
                  onClick={runAIAnalysis}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isAnalyzing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                  {isAnalyzing
                    ? 'Running AI Forensic Scanning Pipeline...'
                    : 'Run AI Extraction & Fraud Analysis'}
                </button>
              </div>

              {/* Animated AI Forensic Scanning Pipeline Stepper + Skeleton */}
              {isAnalyzing && (
                <div className="space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                      AI Forensic Scanning Pipeline
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-indigo-600">
                      Step {scanStepIndex + 1} / {FORENSIC_PIPELINE_STEPS.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {FORENSIC_PIPELINE_STEPS.map((label, idx) => {
                      const done = idx < scanStepIndex;
                      const active = idx === scanStepIndex;
                      return (
                        <div
                          key={label}
                          className={`rounded-xl border px-3 py-2 text-[11px] font-semibold transition ${
                            done
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : active
                                ? 'border-indigo-400 bg-white text-indigo-900 shadow-sm'
                                : 'border-slate-200 bg-white/50 text-slate-400'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            {done ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                            ) : active ? (
                              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600" />
                            ) : (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
                            )}
                            <span>
                              {idx + 1}. {label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Skeleton Loader Preview */}
                  <div className="space-y-2 pt-1">
                    <div className="h-3 w-2/3 animate-pulse rounded bg-indigo-200/60" />
                    <div className="grid grid-cols-3 gap-2">
                      <div className="h-9 animate-pulse rounded-lg bg-indigo-100/80" />
                      <div className="h-9 animate-pulse rounded-lg bg-indigo-100/80" />
                      <div className="h-9 animate-pulse rounded-lg bg-indigo-100/80" />
                    </div>
                  </div>
                </div>
              )}

              {/* AI Extraction Output & Confirmation Form */}
              {extraction && !isAnalyzing && (
                <form
                  onSubmit={handleConfirmSubmit}
                  className="space-y-4 border-t border-slate-200 pt-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        2. AI Extraction &amp; Authenticity Report
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Engine: <span className="font-semibold text-slate-700">{extraction.engineUsed}</span>{' '}
                        • ID:{' '}
                        <span className="font-mono font-semibold text-slate-800">
                          {extraction.suggestedOfferId}
                        </span>
                      </p>
                    </div>
                    <TrustScoreBadge score={extraction.aiTrustScore} />
                  </div>

                  {/* Flags */}
                  <div className="space-y-1.5">
                    {extraction.aiFlags.map((flag, i) => (
                      <div
                        key={`${flag.label}-${i}`}
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                          flag.type === 'positive'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                            : flag.type === 'warning'
                              ? 'border-amber-200 bg-amber-50 text-amber-900'
                              : 'border-red-200 bg-red-50 text-red-900'
                        }`}
                      >
                        {flag.type === 'positive' ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                        ) : flag.type === 'warning' ? (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                        )}
                        <div>
                          <span className="font-semibold">{flag.label}:</span> {flag.detail}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Extracted Fields */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Company Name</label>
                      <input
                        type="text"
                        required
                        value={editCompany}
                        onChange={(e) => setEditCompany(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Role / Title</label>
                      <input
                        type="text"
                        required
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Total CTC (INR)</label>
                      <input
                        type="number"
                        required
                        min={100000}
                        value={editTotalCtc}
                        onChange={(e) => setEditTotalCtc(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Fixed Pay (INR)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={editFixedPay}
                        onChange={(e) => setEditFixedPay(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">
                        Variable Pay (INR)
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={editVariablePay}
                        onChange={(e) => setEditVariablePay(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Offer Expiry Date</label>
                      <input
                        type="date"
                        required
                        value={editExpiryDate}
                        onChange={(e) => setEditExpiryDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600">
                    <div>
                      SHA-256 Hash: <span className="font-semibold">{extraction.documentHash}</span>
                    </div>
                    <div className="truncate">
                      HMAC-SHA256 Seal:{' '}
                      <span className="font-semibold">{extraction.hmacSignature}</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={consentOnUpload}
                      onChange={(e) => setConsentOnUpload(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                    />
                    Allow verified recruiting HRs to view this offer&apos;s CTC details during cross-checks
                  </label>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsUploadOpen(false)}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-600 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {isSubmitting ? 'Signing & Submitting...' : 'Submit to OfferTrust Ledger'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
