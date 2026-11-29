import { useCallback, useEffect, useState } from 'react';
import {
  CANDIDATE_PROFILES,
  HR_PROFILES,
  SEED_AUDIT_LOGS,
  SEED_BLACKLIST,
  SEED_FRAUD_REPORTS,
  SEED_NOTIFICATIONS,
  SEED_OFFERS,
} from '../data/seedData';
import {
  computeDocumentHash,
  generateCandidateOfferId,
  signOfferViaServer,
} from '../services/aiVerificationService';
import {
  getPersistenceModeLabel,
  hydrateFromSupabaseIfAvailable,
  loadInitialLocalState,
  saveLocalState,
  syncAuditToSupabase,
  syncOfferToSupabase,
} from '../services/persistenceAdapter';
import {
  AIFlag,
  AppNotification,
  AuditEvent,
  BlacklistEntry,
  CandidateProfile,
  FraudCategory,
  FraudReport,
  HRProfile,
  Offer,
  OfferStatus,
  TargetEntityType,
  ToastMessage,
  UserRole,
} from '../types';
import { formatINR, generateUniqueId, normalizeString } from '../utils/formatters';

const GEMINI_KEY_STORAGE = 'offertrust_v1_gemini_key';

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  duplicateOfferId?: string;
  reason?: string;
}

export function useOfferTrustStore() {
  const initialState = loadInitialLocalState();

  const [offers, setOffers] = useState<Offer[]>(initialState.offers);
  const [auditLogs, setAuditLogs] = useState<AuditEvent[]>(initialState.auditLogs);
  const [fraudReports, setFraudReports] = useState<FraudReport[]>(initialState.fraudReports);
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>(initialState.blacklist);
  const [notifications, setNotifications] = useState<AppNotification[]>(initialState.notifications);
  const [geminiApiKey, setGeminiApiKey] = useState<string>(
    () => localStorage.getItem(GEMINI_KEY_STORAGE) || ''
  );

  const [activeRole, setActiveRole] = useState<UserRole>('candidate');
  const [currentCandidate, setCurrentCandidate] = useState<CandidateProfile>(CANDIDATE_PROFILES[0]);
  const [currentHR, setCurrentHR] = useState<HRProfile>(HR_PROFILES[0]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const persistenceMode = getPersistenceModeLabel();

  // Hydrate from Supabase if configured
  useEffect(() => {
    let active = true;
    hydrateFromSupabaseIfAvailable().then((remote) => {
      if (!active || !remote) return;
      setOffers(remote.offers);
      setAuditLogs(remote.auditLogs);
      setFraudReports(remote.fraudReports);
      setBlacklist(remote.blacklist);
      setNotifications(remote.notifications);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage automatically
  useEffect(() => {
    saveLocalState({
      offers,
      auditLogs,
      fraudReports,
      blacklist,
      notifications,
    });
  }, [offers, auditLogs, fraudReports, blacklist, notifications]);

  const saveGeminiApiKey = useCallback((key: string) => {
    setGeminiApiKey(key);
    localStorage.setItem(GEMINI_KEY_STORAGE, key);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateUniqueId('TOAST');
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const pushNotification = useCallback(
    (notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => {
      const newNotif: AppNotification = {
        ...notif,
        id: generateUniqueId('NOTIF'),
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [newNotif, ...prev]);
    },
    []
  );

  const appendAudit = useCallback((event: Omit<AuditEvent, 'id' | 'timestamp'>) => {
    const newEvent: AuditEvent = {
      ...event,
      id: generateUniqueId('AUD'),
      timestamp: new Date().toISOString(),
    };
    setAuditLogs((prev) => [...prev, newEvent]);
    void syncAuditToSupabase(newEvent);
  }, []);

  const findDuplicateOffer = useCallback(
    (candidateEmail: string, company: string, role: string, hash?: string): DuplicateCheckResult => {
      const normEmail = normalizeString(candidateEmail);
      const normCompany = normalizeString(company);
      const normRole = normalizeString(role);

      if (hash) {
        const hashMatch = offers.find((o) => o.hash === hash);
        if (hashMatch) {
          return {
            isDuplicate: true,
            duplicateOfferId: hashMatch.id,
            reason: `Identical cryptographic document hash (${hash}) already exists on Offer ${hashMatch.id}.`,
          };
        }
      }

      const tupleMatch = offers.find(
        (o) =>
          normalizeString(o.candidateEmail) === normEmail &&
          normalizeString(o.company) === normCompany &&
          normalizeString(o.role) === normRole
      );
      if (tupleMatch) {
        return {
          isDuplicate: true,
          duplicateOfferId: tupleMatch.id,
          reason: `An active record for ${candidateEmail} at ${tupleMatch.company} (${tupleMatch.role}) already exists as Offer ${tupleMatch.id}.`,
        };
      }

      return { isDuplicate: false };
    },
    [offers]
  );

  const uploadCandidateOffer = useCallback(
    async (input: {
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
      aiFlags: AIFlag[];
      consentShared: boolean;
      rawSnippet: string;
    }): Promise<{ ok: true; offer: Offer } | { ok: false; duplicateOfferId: string; reason: string }> => {
      const dup = findDuplicateOffer(currentCandidate.email, input.company, input.role, input.hash);
      if (dup.isDuplicate && dup.duplicateOfferId) {
        addToast({
          type: 'error',
          title: `Duplicate Offer Blocked (${dup.duplicateOfferId})`,
          description: dup.reason,
        });
        return {
          ok: false,
          duplicateOfferId: dup.duplicateOfferId,
          reason: dup.reason || 'Duplicate offer detected.',
        };
      }

      // Sign canonical payload (re-sign if user edited extracted fields)
      const hmacSignature = await signOfferViaServer({
        id: input.offerId,
        candidateEmail: currentCandidate.email,
        company: input.company,
        role: input.role,
        totalCtc: input.totalCtc,
        fixedPay: input.fixedPay,
        variablePay: input.variablePay,
        hash: input.hash,
      });

      const isBlacklistedCompany = blacklist.some(
        (b) =>
          b.status === 'Blacklisted' &&
          (normalizeString(b.entityName).includes(normalizeString(input.company)) ||
            normalizeString(input.company).includes(normalizeString(b.entityName)))
      );

      const verificationStatus =
        isBlacklistedCompany || input.aiTrustScore < 40 ? 'Rejected' : 'Pending Verification';

      const newOffer: Offer = {
        id: input.offerId,
        candidateName: currentCandidate.name,
        candidateEmail: currentCandidate.email,
        company: input.company,
        companyDomain: input.companyDomain,
        role: input.role,
        totalCtc: input.totalCtc,
        fixedPay: input.fixedPay,
        variablePay: input.variablePay,
        offerStatus: 'Offered',
        verificationStatus,
        aiTrustScore: input.aiTrustScore,
        aiFlags: input.aiFlags,
        consentShared: input.consentShared,
        hash: input.hash,
        hmacSignature,
        issuedBy: `Candidate Upload (${currentCandidate.name})`,
        rejectionReason:
          verificationStatus === 'Rejected'
            ? 'Auto-rejected by OfferTrust AI Fraud Shield due to blacklist match or critical fraud indicators.'
            : undefined,
        issuedDate: new Date().toISOString(),
        expiryDate: input.expiryDate,
        source: 'candidate_uploaded',
        rawDocumentSnippet: input.rawSnippet,
      };

      setOffers((prev) => [newOffer, ...prev]);
      void syncOfferToSupabase(newOffer);

      appendAudit({
        offerId: newOffer.id,
        actor: currentCandidate.name,
        actorRole: 'Candidate',
        action: 'Offer Letter Uploaded & HMAC-Signed',
        details: `Uploaded ${newOffer.company} (${newOffer.role}) offer with SHA-256 hash ${newOffer.hash}.`,
        type: 'upload',
      });

      appendAudit({
        offerId: newOffer.id,
        actor: 'OfferTrust AI Engine v2.6',
        actorRole: 'AI System',
        action: `AI Forensic Scan (${newOffer.aiTrustScore}% Trust Score)`,
        details:
          verificationStatus === 'Rejected'
            ? `Blocked automatically due to high-risk fraud indicators (${newOffer.aiTrustScore}%).`
            : `Extracted ${formatINR(newOffer.totalCtc)} CTC and queued for HR verification.`,
        type: verificationStatus === 'Rejected' ? 'reject' : 'ai',
      });

      pushNotification({
        title:
          verificationStatus === 'Rejected'
            ? 'High-Risk Offer Auto-Blocked'
            : 'New Offer Queued for Verification',
        message: `${currentCandidate.name} uploaded ${newOffer.company} offer ${newOffer.id} (${formatINR(newOffer.totalCtc)}) — AI Score ${newOffer.aiTrustScore}%.`,
        targetRole: 'all',
        severity: verificationStatus === 'Rejected' ? 'danger' : 'warning',
        relatedOfferId: newOffer.id,
      });

      addToast({
        type: verificationStatus === 'Rejected' ? 'warning' : 'success',
        title:
          verificationStatus === 'Rejected'
            ? `Offer ${newOffer.id} Flagged & Rejected`
            : `Offer ${newOffer.id} Submitted`,
        description:
          verificationStatus === 'Rejected'
            ? 'Fraud Shield blocked this offer due to severe risk signals.'
            : 'Cryptographically signed and queued in HR Portal for verification.',
      });

      return { ok: true, offer: newOffer };
    },
    [addToast, appendAudit, blacklist, currentCandidate, findDuplicateOffer, pushNotification]
  );

  const updateOfferStatus = useCallback(
    (offerId: string, newStatus: OfferStatus) => {
      const target = offers.find((o) => o.id === offerId);
      if (!target || target.offerStatus === newStatus) return;

      const updated: Offer = { ...target, offerStatus: newStatus };
      setOffers((prev) => prev.map((o) => (o.id === offerId ? updated : o)));
      void syncOfferToSupabase(updated);

      appendAudit({
        offerId,
        actor: currentCandidate.name,
        actorRole: 'Candidate',
        action: `Offer Status Updated to ${newStatus}`,
        details: `Candidate changed status from ${target.offerStatus} to ${newStatus} for ${target.company}.`,
        type: 'status',
      });

      pushNotification({
        title: `Offer Status Changed: ${newStatus}`,
        message: `${target.candidateName} marked ${target.company} offer ${offerId} as "${newStatus}".`,
        targetRole: 'hr',
        severity: newStatus === 'Accepted' || newStatus === 'Joined' ? 'success' : 'info',
        relatedOfferId: offerId,
      });

      addToast({
        type: 'success',
        title: `Status Updated to ${newStatus}`,
        description: `Audit trail recorded for ${offerId}. HR notified.`,
      });
    },
    [addToast, appendAudit, currentCandidate.name, offers, pushNotification]
  );

  const toggleOfferConsent = useCallback(
    (offerId: string) => {
      const target = offers.find((o) => o.id === offerId);
      if (!target) return;
      const nextConsent = !target.consentShared;
      const updated: Offer = { ...target, consentShared: nextConsent };

      setOffers((prev) => prev.map((o) => (o.id === offerId ? updated : o)));
      void syncOfferToSupabase(updated);

      appendAudit({
        offerId,
        actor: currentCandidate.name,
        actorRole: 'Candidate',
        action: nextConsent
          ? 'Compensation Consent Enabled (Public to HRs)'
          : 'Compensation Consent Locked (Zero-Trust Redacted)',
        details: nextConsent
          ? 'External recruiting HRs can now view verified CTC breakdown during cross-check.'
          : 'Server-side redaction enabled; CTC fields stripped on /api/hr-crosscheck.',
        type: 'consent',
      });

      addToast({
        type: 'info',
        title: nextConsent ? 'CTC Visibility: Public to HRs' : 'CTC Visibility: Zero-Trust Locked',
        description: `${target.company} (${offerId}) consent preferences updated.`,
      });
    },
    [addToast, appendAudit, currentCandidate.name, offers]
  );

  const issueOfficialOffer = useCallback(
    async (input: {
      candidateEmail: string;
      candidateName?: string;
      role: string;
      totalCtc: number;
      fixedPay: number;
      variablePay: number;
      expiryDate: string;
    }): Promise<{ ok: true; offer: Offer } | { ok: false; duplicateOfferId: string; reason: string }> => {
      const dup = findDuplicateOffer(input.candidateEmail, currentHR.company, input.role);
      if (dup.isDuplicate && dup.duplicateOfferId) {
        addToast({
          type: 'error',
          title: `Duplicate Offer Prevented (${dup.duplicateOfferId})`,
          description: dup.reason,
        });
        return {
          ok: false,
          duplicateOfferId: dup.duplicateOfferId,
          reason: dup.reason || 'Duplicate offer exists.',
        };
      }

      const offerId = generateCandidateOfferId(offers.map((o) => o.id));
      const cleanEmail = input.candidateEmail.trim().toLowerCase();
      const hash = await computeDocumentHash(
        `${offerId}|${cleanEmail}|${currentHR.company}|${input.role}|${input.totalCtc}|${currentHR.digitalSignatureId}`
      );
      const hmacSignature = await signOfferViaServer({
        id: offerId,
        candidateEmail: cleanEmail,
        company: currentHR.company,
        role: input.role.trim(),
        totalCtc: input.totalCtc,
        fixedPay: input.fixedPay,
        variablePay: input.variablePay,
        hash,
      });

      const resolvedName =
        input.candidateName?.trim() ||
        CANDIDATE_PROFILES.find((c) => normalizeString(c.email) === normalizeString(cleanEmail))?.name ||
        cleanEmail.split('@')[0].replace(/[._]/g, ' ');

      const newOffer: Offer = {
        id: offerId,
        candidateName: resolvedName,
        candidateEmail: cleanEmail,
        company: currentHR.company,
        companyDomain: currentHR.domain,
        role: input.role.trim(),
        totalCtc: input.totalCtc,
        fixedPay: input.fixedPay,
        variablePay: input.variablePay,
        offerStatus: 'Offered',
        verificationStatus: 'Verified',
        aiTrustScore: 100,
        aiFlags: [
          {
            type: 'positive',
            label: 'Direct Verified Corporate Issuer',
            detail: `Issued directly by ${currentHR.name} (${currentHR.email}) using signature ${currentHR.digitalSignatureId}.`,
          },
          {
            type: 'positive',
            label: 'Standard CTC Breakdown',
            detail: `Fixed pay is ${Math.round((input.fixedPay / Math.max(1, input.totalCtc)) * 100)}% of Total CTC.`,
          },
        ],
        consentShared: true,
        hash,
        hmacSignature,
        issuedBy: `${currentHR.name} (${currentHR.email})`,
        verifiedBy: `${currentHR.name} (${currentHR.company} Verified Issuer)`,
        issuedDate: new Date().toISOString(),
        expiryDate: input.expiryDate,
        source: 'hr_issued',
        rawDocumentSnippet: `${currentHR.company} Official Offer | ${input.role} | Total CTC: ${formatINR(input.totalCtc)} | Digital Signature: ${currentHR.digitalSignatureId}`,
      };

      setOffers((prev) => [newOffer, ...prev]);
      void syncOfferToSupabase(newOffer);

      appendAudit({
        offerId: newOffer.id,
        actor: `${currentHR.name} (${currentHR.email})`,
        actorRole: 'HR',
        action: 'Official Offer Issued & HMAC-SHA256 Signed',
        details: `Issued verified ${newOffer.role} offer (${formatINR(newOffer.totalCtc)}) to ${newOffer.candidateEmail}.`,
        type: 'issue',
      });

      pushNotification({
        title: `New Verified Offer from ${currentHR.company}`,
        message: `${currentHR.company} issued official offer ${newOffer.id} for ${newOffer.role} (${formatINR(newOffer.totalCtc)}).`,
        targetRole: 'candidate',
        severity: 'success',
        relatedOfferId: newOffer.id,
      });

      addToast({
        type: 'success',
        title: `Official Offer ${newOffer.id} Issued`,
        description: `HMAC-SHA256 signed and delivered to ${newOffer.candidateEmail}.`,
      });

      return { ok: true, offer: newOffer };
    },
    [addToast, appendAudit, currentHR, findDuplicateOffer, offers, pushNotification]
  );

  const verifyPendingOffer = useCallback(
    (offerId: string) => {
      const target = offers.find((o) => o.id === offerId);
      if (!target) return;

      const updated: Offer = {
        ...target,
        verificationStatus: 'Verified',
        verifiedBy: `${currentHR.name} (${currentHR.company} Verified Verifier)`,
        aiTrustScore: Math.max(target.aiTrustScore, 96),
        aiFlags: [
          ...target.aiFlags.filter((f) => f.label !== 'Awaiting HR Counter-Signature'),
          {
            type: 'positive',
            label: 'HR Counter-Signature Verified',
            detail: `Verified and digitally signed by ${currentHR.name} (${currentHR.digitalSignatureId}).`,
          },
        ],
      };

      setOffers((prev) => prev.map((o) => (o.id === offerId ? updated : o)));
      void syncOfferToSupabase(updated);

      appendAudit({
        offerId,
        actor: `${currentHR.name} (${currentHR.company} HR)`,
        actorRole: 'HR',
        action: 'Verified & Signed Offer',
        details: `HR counter-signed candidate-uploaded offer ${offerId} (${target.company} — ${target.role}).`,
        type: 'verify',
      });

      pushNotification({
        title: `Offer ${offerId} Verified`,
        message: `${currentHR.name} verified and signed ${target.company} offer ${offerId}.`,
        targetRole: 'candidate',
        severity: 'success',
        relatedOfferId: offerId,
      });

      addToast({
        type: 'success',
        title: `Offer ${offerId} Verified & Signed`,
        description: 'Status updated to Verified and cryptographic audit trail sealed.',
      });
    },
    [addToast, appendAudit, currentHR, offers, pushNotification]
  );

  const rejectPendingOffer = useCallback(
    (offerId: string, reason: string) => {
      const target = offers.find((o) => o.id === offerId);
      if (!target) return;
      const cleanReason = reason.trim() || 'Rejected during HR verification review due to discrepancy.';

      const updated: Offer = {
        ...target,
        verificationStatus: 'Rejected',
        verifiedBy: `${currentHR.name} (${currentHR.company} HR)`,
        rejectionReason: cleanReason,
      };

      setOffers((prev) => prev.map((o) => (o.id === offerId ? updated : o)));
      void syncOfferToSupabase(updated);

      appendAudit({
        offerId,
        actor: `${currentHR.name} (${currentHR.company} HR)`,
        actorRole: 'HR',
        action: 'Offer Rejected as Invalid',
        details: cleanReason,
        type: 'reject',
      });

      pushNotification({
        title: `Offer ${offerId} Rejected`,
        message: `${target.company} offer ${offerId} was rejected: ${cleanReason}`,
        targetRole: 'candidate',
        severity: 'danger',
        relatedOfferId: offerId,
      });

      addToast({
        type: 'warning',
        title: `Offer ${offerId} Rejected`,
        description: cleanReason,
      });
    },
    [addToast, appendAudit, currentHR, offers, pushNotification]
  );

  const submitFraudReport = useCallback(
    (input: {
      targetType: TargetEntityType;
      entityNameOrEmail: string;
      offerId?: string;
      category: FraudCategory;
      evidenceNotes: string;
      reportedBy: string;
    }) => {
      const reportId = generateUniqueId('FR');
      const newReport: FraudReport = {
        id: reportId,
        targetType: input.targetType,
        entityNameOrEmail: input.entityNameOrEmail.trim(),
        offerId: input.offerId?.trim() || undefined,
        category: input.category,
        evidenceNotes: input.evidenceNotes.trim(),
        reportedBy: input.reportedBy,
        reportedAt: new Date().toISOString(),
        status: 'Under Review',
      };

      setFraudReports((prev) => [newReport, ...prev]);

      const existsInBlacklist = blacklist.some(
        (b) => normalizeString(b.entityName) === normalizeString(input.entityNameOrEmail)
      );
      if (!existsInBlacklist) {
        const isEmail = input.entityNameOrEmail.includes('@');
        const newEntry: BlacklistEntry = {
          id: generateUniqueId('BL'),
          entityName: input.entityNameOrEmail.trim(),
          entityIdentifier: isEmail ? input.entityNameOrEmail.trim() : undefined,
          entityType: input.targetType,
          status: 'Under Investigation',
          reason: `${input.category}: ${input.evidenceNotes.trim()}`,
          reportedDate: new Date().toISOString().split('T')[0],
        };
        setBlacklist((prev) => [newEntry, ...prev]);
      }

      pushNotification({
        title: 'New Fraud Report Submitted',
        message: `${input.targetType} "${input.entityNameOrEmail}" reported for ${input.category}.`,
        targetRole: 'admin',
        severity: 'danger',
        relatedOfferId: input.offerId?.trim() || undefined,
      });

      addToast({
        type: 'warning',
        title: `Fraud Report ${reportId} Filed`,
        description: 'Submitted to TPO Admin Investigation Queue.',
      });
    },
    [addToast, blacklist, pushNotification]
  );

  const adminResolveFraudReport = useCallback(
    (reportId: string, decision: 'blacklist' | 'dismiss', adminNotes: string) => {
      const report = fraudReports.find((r) => r.id === reportId);
      if (!report) return;

      const resolvedStatus = decision === 'blacklist' ? 'Approved & Blacklisted' : 'Dismissed';
      setFraudReports((prev) =>
        prev.map((r) =>
          r.id === reportId ? { ...r, status: resolvedStatus, adminNotes: adminNotes.trim() } : r
        )
      );

      if (decision === 'blacklist') {
        const normTarget = normalizeString(report.entityNameOrEmail);
        setBlacklist((prev) => {
          const idx = prev.findIndex(
            (b) =>
              normTarget.includes(normalizeString(b.entityName)) ||
              normalizeString(b.entityName).includes(normTarget) ||
              (b.entityIdentifier && normTarget.includes(b.entityIdentifier.toLowerCase()))
          );
          if (idx >= 0) {
            return prev.map((b, i) =>
              i === idx
                ? {
                    ...b,
                    status: 'Blacklisted',
                    reason: adminNotes.trim() || `${report.category}: ${report.evidenceNotes}`,
                  }
                : b
            );
          }
          return [
            {
              id: generateUniqueId('BL'),
              entityName: report.entityNameOrEmail,
              entityType: report.targetType,
              status: 'Blacklisted',
              reason: adminNotes.trim() || `${report.category}: ${report.evidenceNotes}`,
              reportedDate: new Date().toISOString().split('T')[0],
            },
            ...prev,
          ];
        });
      } else {
        setBlacklist((prev) =>
          prev.map((b) =>
            normalizeString(b.entityName) === normalizeString(report.entityNameOrEmail) &&
            b.status === 'Under Investigation'
              ? {
                  ...b,
                  status: 'Cleared',
                  resolutionNotes: adminNotes.trim() || 'Report dismissed after review.',
                }
              : b
          )
        );
      }

      pushNotification({
        title: decision === 'blacklist' ? 'Entity Blacklisted by TPO Admin' : 'Fraud Report Dismissed',
        message: `${report.entityNameOrEmail} was ${decision === 'blacklist' ? 'added to the Public Blacklist' : 'cleared after TPO investigation'}.`,
        targetRole: 'all',
        severity: decision === 'blacklist' ? 'danger' : 'info',
      });

      addToast({
        type: decision === 'blacklist' ? 'error' : 'info',
        title: decision === 'blacklist' ? 'Entity Blacklisted' : 'Report Dismissed',
        description: `${report.entityNameOrEmail} status updated on Public Registry.`,
      });
    },
    [addToast, fraudReports, pushNotification]
  );

  const submitBlacklistAppeal = useCallback(
    (blacklistId: string, appealNotes: string) => {
      const entry = blacklist.find((b) => b.id === blacklistId);
      if (!entry) return;

      setBlacklist((prev) =>
        prev.map((b) =>
          b.id === blacklistId
            ? {
                ...b,
                status: 'Appealed',
                appealNotes: appealNotes.trim(),
                appealSubmittedAt: new Date().toISOString().split('T')[0],
              }
            : b
        )
      );

      pushNotification({
        title: `Appeal Filed: ${entry.entityName}`,
        message: `${entry.entityName} submitted verification documents for TPO appeal review.`,
        targetRole: 'admin',
        severity: 'warning',
      });

      addToast({
        type: 'info',
        title: 'Appeal Submitted',
        description: `TPO Admin notified to review appeal for ${entry.entityName}.`,
      });
    },
    [addToast, blacklist, pushNotification]
  );

  const adminResolveAppeal = useCallback(
    (blacklistId: string, decision: 'uphold' | 'clear', resolutionNotes: string) => {
      const entry = blacklist.find((b) => b.id === blacklistId);
      if (!entry) return;

      const nextStatus = decision === 'uphold' ? 'Blacklisted' : 'Cleared';
      setBlacklist((prev) =>
        prev.map((b) =>
          b.id === blacklistId
            ? {
                ...b,
                status: nextStatus,
                resolutionNotes: resolutionNotes.trim(),
                reason:
                  decision === 'uphold'
                    ? `${b.reason} [Appeal Denied: ${resolutionNotes.trim()}]`
                    : `Cleared on Appeal: ${resolutionNotes.trim()}`,
              }
            : b
        )
      );

      pushNotification({
        title: `Appeal ${decision === 'clear' ? 'Approved (Cleared)' : 'Denied (Blacklisted)'}`,
        message: `${entry.entityName} appeal resolved: ${resolutionNotes.trim()}`,
        targetRole: 'all',
        severity: decision === 'clear' ? 'success' : 'danger',
      });

      addToast({
        type: decision === 'clear' ? 'success' : 'warning',
        title: decision === 'clear' ? `${entry.entityName} Cleared` : `${entry.entityName} Remains Blacklisted`,
        description: resolutionNotes.trim(),
      });
    },
    [addToast, blacklist, pushNotification]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const resetDemoData = useCallback(() => {
    setOffers(SEED_OFFERS);
    setAuditLogs(SEED_AUDIT_LOGS);
    setFraudReports(SEED_FRAUD_REPORTS);
    setBlacklist(SEED_BLACKLIST);
    setNotifications(SEED_NOTIFICATIONS);
    saveLocalState({
      offers: SEED_OFFERS,
      auditLogs: SEED_AUDIT_LOGS,
      fraudReports: SEED_FRAUD_REPORTS,
      blacklist: SEED_BLACKLIST,
      notifications: SEED_NOTIFICATIONS,
    });

    addToast({
      type: 'success',
      title: 'Demo Data Restored',
      description: 'All offers, HMAC signatures, audit logs, and blacklist entries reset to PromptWars 2026 seed state.',
    });
  }, [addToast]);

  return {
    offers,
    auditLogs,
    fraudReports,
    blacklist,
    notifications,
    geminiApiKey,
    saveGeminiApiKey,
    persistenceMode,
    activeRole,
    setActiveRole,
    currentCandidate,
    setCurrentCandidate,
    currentHR,
    setCurrentHR,
    toasts,
    addToast,
    dismissToast,
    uploadCandidateOffer,
    updateOfferStatus,
    toggleOfferConsent,
    issueOfficialOffer,
    verifyPendingOffer,
    rejectPendingOffer,
    submitFraudReport,
    adminResolveFraudReport,
    submitBlacklistAppeal,
    adminResolveAppeal,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };
}
