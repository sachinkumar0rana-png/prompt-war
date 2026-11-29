import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Fingerprint,
  History,
  KeyRound,
  Lock,
  Printer,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { verifyOfferSignatureOnServer } from '../services/aiVerificationService';
import { AuditEvent, Offer, SignatureVerificationResult } from '../types';
import { formatINR, formatShortDate, formatTimestamp } from '../utils/formatters';
import { OfferStatusPill, TrustScoreBadge, VerificationBadge } from './StatusBadge';

interface AuditModalProps {
  offer: Offer | null;
  auditLogs: AuditEvent[];
  onClose: () => void;
}

export const AuditModal: React.FC<AuditModalProps> = ({ offer, auditLogs, onClose }) => {
  const [copiedHash, setCopiedHash] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<SignatureVerificationResult | null>(null);
  const [tamperSimulated, setTamperSimulated] = useState(false);

  useEffect(() => {
    setVerifyResult(null);
    setTamperSimulated(false);
  }, [offer?.id]);

  useEffect(() => {
    if (!offer) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [offer, onClose]);

  if (!offer) return null;

  const events = auditLogs
    .filter((log) => log.offerId === offer.id)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const handleCopyHash = () => {
    navigator.clipboard?.writeText(offer.hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  const handleVerifySignature = async (simulateTamper = false) => {
    setVerifying(true);
    setTamperSimulated(simulateTamper);
    try {
      const payloadToVerify: Offer = simulateTamper
        ? { ...offer, totalCtc: offer.totalCtc + 500000 }
        : offer;
      const result = await verifyOfferSignatureOnServer(payloadToVerify);
      setVerifyResult(result);
    } finally {
      setVerifying(false);
    }
  };

  const handleDownloadCertificate = () => {
    const certificate = {
      certificateVersion: 'OfferTrust-Cert-v2.0',
      exportedAt: new Date().toISOString(),
      offerId: offer.id,
      company: offer.company,
      role: offer.role,
      candidateEmail: offer.candidateEmail,
      verificationStatus: offer.verificationStatus,
      offerStatus: offer.offerStatus,
      aiTrustScore: offer.aiTrustScore,
      compensation: {
        totalCtc: offer.totalCtc,
        fixedPay: offer.fixedPay,
        variablePay: offer.variablePay,
      },
      cryptography: {
        sha256DocumentHash: offer.hash,
        hmacSha256Signature: offer.hmacSignature,
        liveVerificationResult: verifyResult || 'Not yet triggered in modal',
      },
      auditTrail: events,
    };

    const blob = new Blob([JSON.stringify(certificate, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OfferTrust_Certificate_${offer.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getEventIcon = (type: AuditEvent['type']) => {
    switch (type) {
      case 'issue':
        return <Building2 className="h-4 w-4 text-emerald-600" />;
      case 'upload':
        return <FileCheck2 className="h-4 w-4 text-sky-600" />;
      case 'ai':
        return <Bot className="h-4 w-4 text-indigo-600" />;
      case 'verify':
        return <ShieldCheck className="h-4 w-4 text-emerald-600" />;
      case 'reject':
        return <XCircle className="h-4 w-4 text-red-600" />;
      case 'consent':
        return <Lock className="h-4 w-4 text-amber-600" />;
      case 'status':
        return <UserCheck className="h-4 w-4 text-slate-700" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Verification Certificate for ${offer.id}`}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Certificate Top Banner */}
        <div className="relative bg-gradient-to-br from-[#0F172A] via-[#152238] to-[#0B1220] px-6 py-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close certificate modal"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-wrap items-center gap-3 pr-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 ring-1 ring-emerald-400/40">
              <ShieldCheck className="h-6 w-6 text-[#10B981]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Tamper-Evident Digital Certificate
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-200">
                  {offer.id}
                </span>
              </div>
              <h2 className="mt-0.5 text-lg font-bold text-white">
                {offer.company} — {offer.role}
              </h2>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <VerificationBadge status={offer.verificationStatus} />
            <OfferStatusPill status={offer.offerStatus} />
            <TrustScoreBadge score={offer.aiTrustScore} />
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 px-2.5 py-0.5 text-xs font-medium text-slate-200">
              {offer.consentShared ? (
                <>
                  <Eye className="h-3.5 w-3.5 text-emerald-400" />
                  CTC Consent: Public to HRs
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                  CTC Consent: Zero-Trust Locked
                </>
              )}
            </span>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {/* Live Cryptographic HMAC-SHA256 Verification Box */}
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 shadow-sm">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <KeyRound className="h-4 w-4 text-indigo-600" />
                  Live Cryptographic Signature Verification
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Re-computes HMAC-SHA256 over canonical offer fields via{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                    /api/verify-signature
                  </code>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => handleVerifySignature(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  {verifying ? 'Verifying...' : 'Verify HMAC-SHA256 Signature'}
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => handleVerifySignature(true)}
                  title="Test tamper detection by altering CTC by +₹5,00,000 before verifying"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                  Test Tamper
                </button>
              </div>
            </div>

            {verifyResult && (
              <div
                className={`mt-3.5 flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
                  verifyResult.authentic
                    ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950'
                    : 'border-red-300 bg-red-50/90 text-red-950'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      verifyResult.authentic ? 'bg-[#10B981] text-white' : 'bg-[#EF4444] text-white'
                    }`}
                  >
                    {verifyResult.authentic ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <XCircle className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide">
                      {verifyResult.message}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] opacity-80">
                      Sig: {verifyResult.providedSignaturePreview} • Mode:{' '}
                      {verifyResult.executionMode === 'serverless'
                        ? 'Vercel Serverless'
                        : 'WebCrypto Fallback'}
                      {tamperSimulated ? ' (Simulated +₹5L CTC Tampering)' : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    verifyResult.authentic
                      ? 'bg-emerald-200/70 text-emerald-900'
                      : 'bg-red-200/70 text-red-900'
                  }`}
                >
                  {verifyResult.algorithm}
                </span>
              </div>
            )}
          </div>

          {/* Rejection Alert if Rejected */}
          {offer.verificationStatus === 'Rejected' && offer.rejectionReason && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
              <div>
                <h4 className="text-sm font-bold text-red-900">Verification Rejected</h4>
                <p className="mt-0.5 text-sm text-red-700">{offer.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Cryptographic Metadata Grid */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Candidate</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{offer.candidateName}</p>
              <p className="text-xs text-slate-500">{offer.candidateEmail}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Issuer / Verifier Identity
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {offer.verifiedBy || offer.issuedBy}
              </p>
              <p className="text-xs text-slate-500">
                Issued {formatShortDate(offer.issuedDate)} • Expires {offer.expiryDate}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                SHA-256 Document Fingerprint &amp; HMAC Seal
              </p>
              <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <div className="flex items-center gap-2 overflow-hidden">
                  <Fingerprint className="h-4 w-4 shrink-0 text-emerald-600" />
                  <code className="truncate font-mono text-xs text-slate-800">{offer.hash}</code>
                </div>
                <button
                  type="button"
                  onClick={handleCopyHash}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-200"
                >
                  {copiedHash ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Hash
                    </>
                  )}
                </button>
              </div>
              {offer.hmacSignature && (
                <p className="mt-1.5 truncate font-mono text-[11px] text-slate-500">
                  HMAC-SHA256: <span className="text-slate-700">{offer.hmacSignature}</span>
                </p>
              )}
            </div>
          </div>

          {/* Compensation Breakdown */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Total Annual CTC</p>
              <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg">
                {formatINR(offer.totalCtc)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Fixed Base Pay</p>
              <p className="mt-1 text-base font-bold text-emerald-700 sm:text-lg">
                {formatINR(offer.fixedPay)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Variable / Bonus</p>
              <p className="mt-1 text-base font-bold text-slate-700 sm:text-lg">
                {formatINR(offer.variablePay)}
              </p>
            </div>
          </div>

          {/* AI Trust Score Breakdown */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Bot className="h-4 w-4 text-indigo-600" />
                AI Authenticity &amp; Fraud Signal Breakdown
              </h3>
              <span className="text-xs font-semibold text-slate-500">
                Overall Trust Score: {offer.aiTrustScore}%
              </span>
            </div>
            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  offer.aiTrustScore >= 85
                    ? 'bg-[#10B981]'
                    : offer.aiTrustScore >= 55
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#EF4444]'
                }`}
                style={{ width: `${offer.aiTrustScore}%` }}
              />
            </div>
            <div className="space-y-2">
              {offer.aiFlags.map((flag, idx) => (
                <div
                  key={`${flag.label}-${idx}`}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                    flag.type === 'positive'
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : flag.type === 'warning'
                        ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                        : 'border-red-200 bg-red-50/70 text-red-900'
                  }`}
                >
                  {flag.type === 'positive' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                  ) : flag.type === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                  )}
                  <div>
                    <span className="font-semibold">{flag.label}:</span>{' '}
                    <span className="opacity-90">{flag.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Chronological Digital Audit Trail */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <History className="h-4 w-4 text-slate-700" />
              Chronological Digital Audit Trail ({events.length} events)
            </h3>
            {events.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                No audit events recorded yet.
              </p>
            ) : (
              <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-0.5 before:bg-slate-200">
                {events.map((event) => (
                  <div key={event.id} className="relative">
                    <div className="absolute -left-6 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm">
                      {getEventIcon(event.type)}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{event.action}</span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {formatTimestamp(event.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{event.details}</p>
                      <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                        Actor: <span className="text-slate-700">{event.actor}</span> ({event.actorRole})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Export / Print Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <span className="text-[11px] text-slate-500">
              Press <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono">Esc</kbd> to close
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Certificate
              </button>
              <button
                type="button"
                onClick={handleDownloadCertificate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download JSON Certificate
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
