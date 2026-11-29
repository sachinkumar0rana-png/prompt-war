export type UserRole = 'candidate' | 'hr' | 'admin' | 'public';

export type OfferStatus = 'Offered' | 'Accepted' | 'Declined' | 'Withdrawn' | 'Joined';

export type VerificationStatus = 'Verified' | 'Pending Verification' | 'Rejected' | 'Expired';

export type BlacklistStatus = 'Blacklisted' | 'Under Investigation' | 'Appealed' | 'Cleared';

export type TargetEntityType = 'Candidate' | 'HR' | 'Company';

export type FraudCategory =
  | 'Forged Offer Letter'
  | 'Fake Job / Deposit Scam'
  | 'Inflated CTC Claim'
  | 'Impersonation';

export interface AIFlag {
  type: 'positive' | 'warning' | 'danger';
  label: string;
  detail: string;
}

export interface Offer {
  id: string;
  candidateName: string;
  candidateEmail: string;
  company: string;
  companyDomain?: string;
  role: string;
  totalCtc: number;
  fixedPay: number;
  variablePay: number;
  offerStatus: OfferStatus;
  verificationStatus: VerificationStatus;
  aiTrustScore: number;
  aiFlags: AIFlag[];
  consentShared: boolean;
  hash: string;
  hmacSignature: string;
  issuedBy: string;
  verifiedBy?: string;
  rejectionReason?: string;
  issuedDate: string;
  expiryDate: string;
  source: 'hr_issued' | 'candidate_uploaded';
  rawDocumentSnippet?: string;
}

export type RedactedField = '[REDACTED_BY_CANDIDATE_CONSENT]';

export interface HRCrossCheckOffer {
  id: string;
  candidateEmail: string;
  company: string;
  role: string;
  totalCtc: number | RedactedField;
  fixedPay: number | RedactedField;
  variablePay: number | RedactedField;
  offerStatus: OfferStatus;
  verificationStatus: VerificationStatus;
  aiTrustScore: number;
  consentShared: boolean;
  hash: string;
  hmacSignature: string;
  issuedDate: string;
  expiryDate: string;
}

export interface HRCrossCheckResponse {
  candidateEmail: string;
  requesterCompany: string;
  zeroTrustPolicy: 'STRICT_CONSENT_REDACTION_ACTIVE';
  executionMode: 'serverless' | 'local-zero-trust-fallback';
  serverTimestamp: string;
  totalActiveCount: number;
  totalVerifiedCount: number;
  redactedCount: number;
  offers: HRCrossCheckOffer[];
}

export interface SignatureVerificationResult {
  offerId: string;
  authentic: boolean;
  algorithm: string;
  expectedSignaturePreview: string;
  providedSignaturePreview: string;
  verifiedAt: string;
  executionMode: 'serverless' | 'local-webcrypto';
  message: string;
}

export interface AuditEvent {
  id: string;
  offerId: string;
  timestamp: string;
  actor: string;
  actorRole: 'Candidate' | 'HR' | 'AI System' | 'TPO Admin';
  action: string;
  details: string;
  type: 'upload' | 'ai' | 'verify' | 'reject' | 'status' | 'consent' | 'issue';
}

export interface FraudReport {
  id: string;
  targetType: TargetEntityType;
  entityNameOrEmail: string;
  offerId?: string;
  category: FraudCategory;
  evidenceNotes: string;
  reportedBy: string;
  reportedAt: string;
  status: 'Under Review' | 'Approved & Blacklisted' | 'Dismissed';
  adminNotes?: string;
}

export interface BlacklistEntry {
  id: string;
  entityName: string;
  entityIdentifier?: string;
  entityType: TargetEntityType;
  status: BlacklistStatus;
  reason: string;
  reportedDate: string;
  appealNotes?: string;
  appealSubmittedAt?: string;
  resolutionNotes?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  targetRole: 'all' | 'candidate' | 'hr' | 'admin';
  severity: 'info' | 'success' | 'warning' | 'danger';
  relatedOfferId?: string;
}

export interface CandidateProfile {
  name: string;
  email: string;
  degree: string;
  cgpa: number;
  rollNumber: string;
  institution: string;
}

export interface HRProfile {
  name: string;
  email: string;
  title: string;
  company: string;
  domain: string;
  organizationStatus: 'Verified Organization' | 'Pending Verification';
  digitalSignatureId: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}
