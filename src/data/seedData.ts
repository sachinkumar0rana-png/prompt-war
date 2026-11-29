import {
  AppNotification,
  AuditEvent,
  BlacklistEntry,
  CandidateProfile,
  FraudReport,
  HRProfile,
  Offer,
} from '../types';

export const CANDIDATE_PROFILES: CandidateProfile[] = [
  {
    name: 'Aarav Sharma',
    email: 'aarav.sharma@college.edu',
    degree: 'B.Tech CSE',
    cgpa: 8.9,
    rollNumber: '22CS1048',
    institution: 'National Institute of Technology',
  },
  {
    name: 'Sneha Verma',
    email: 'sneha.verma@college.edu',
    degree: 'B.Tech IT',
    cgpa: 9.3,
    rollNumber: '22IT1012',
    institution: 'National Institute of Technology',
  },
];

export const HR_PROFILES: HRProfile[] = [
  {
    name: 'Priya Nair',
    email: 'priya.nair@razorpay.com',
    title: 'Talent Acquisition Lead',
    company: 'Razorpay',
    domain: 'razorpay.com',
    organizationStatus: 'Verified Organization',
    digitalSignatureId: 'SIG-RZP-2026-IND-9941',
  },
  {
    name: 'Karan Malhotra',
    email: 'karan.m@cred.club',
    title: 'Engineering Recruiter',
    company: 'Cred',
    domain: 'cred.club',
    organizationStatus: 'Verified Organization',
    digitalSignatureId: 'SIG-CRD-2026-IND-4420',
  },
];

export const SEED_OFFERS: Offer[] = [
  {
    id: 'OT-2026-8410',
    candidateName: 'Aarav Sharma',
    candidateEmail: 'aarav.sharma@college.edu',
    company: 'Razorpay',
    companyDomain: 'razorpay.com',
    role: 'SDE-1 (Backend)',
    totalCtc: 1850000,
    fixedPay: 1500000,
    variablePay: 350000,
    offerStatus: 'Offered',
    verificationStatus: 'Verified',
    aiTrustScore: 98,
    aiFlags: [
      {
        type: 'positive',
        label: 'Official HR Domain Match',
        detail: 'Digitally signed by verified domain @razorpay.com (DKIM & MCA matched).',
      },
      {
        type: 'positive',
        label: 'Standard CTC Breakdown',
        detail: 'Fixed component is 81.1% of Total CTC, within healthy industry norms.',
      },
      {
        type: 'positive',
        label: 'Cryptographic Signatory Validated',
        detail: 'Signatory Priya Nair matched official Razorpay HR ledger.',
      },
    ],
    consentShared: true,
    hash: 'sha256_rzp_8410',
    hmacSignature: 'cfe29d5297bfc56acafd96cf9ee6b1c018cb56bc6d6fd6cfc42c56df12035c02',
    issuedBy: 'Priya Nair (priya.nair@razorpay.com)',
    verifiedBy: 'Priya Nair (Razorpay Verified Issuer)',
    issuedDate: '2026-11-10T10:15:00.000Z',
    expiryDate: '2026-12-15',
    source: 'hr_issued',
    rawDocumentSnippet:
      'Razorpay Software Pvt Ltd | Offer of Employment for SDE-1 (Backend) | Total CTC: ₹18,50,000 (Fixed: ₹15,00,000, Performance Variable: ₹3,50,000).',
  },
  {
    id: 'OT-2026-8411',
    candidateName: 'Aarav Sharma',
    candidateEmail: 'aarav.sharma@college.edu',
    company: 'Infosys',
    companyDomain: 'infosys.com',
    role: 'Specialist Programmer',
    totalCtc: 950000,
    fixedPay: 850000,
    variablePay: 100000,
    offerStatus: 'Accepted',
    verificationStatus: 'Verified',
    aiTrustScore: 95,
    aiFlags: [
      {
        type: 'positive',
        label: 'Official HR Domain Match',
        detail: 'Verified issuer domain @infosys.com.',
      },
      {
        type: 'positive',
        label: 'Standard CTC Breakdown',
        detail: 'Fixed pay comprises 89.5% of Total CTC.',
      },
    ],
    consentShared: false,
    hash: 'sha256_infy_8411',
    hmacSignature: '88df6c5989aad8c875cddd87fde54c8a2170f4a93c8382cbc98490fe55b8612e',
    issuedBy: 'Campus Talent Team (careers@infosys.com)',
    verifiedBy: 'Infosys Campus Verification Desk',
    issuedDate: '2026-10-18T09:30:00.000Z',
    expiryDate: '2026-11-25',
    source: 'candidate_uploaded',
    rawDocumentSnippet:
      'Infosys Limited | Specialist Programmer Role | Annual Compensation: ₹9,50,000 (Fixed: ₹8,50,000, Variable Bonus: ₹1,00,000).',
  },
  {
    id: 'OT-2026-8412',
    candidateName: 'Aarav Sharma',
    candidateEmail: 'aarav.sharma@college.edu',
    company: 'Cred',
    companyDomain: 'cred.club',
    role: 'Frontend Engineer',
    totalCtc: 2200000,
    fixedPay: 1900000,
    variablePay: 300000,
    offerStatus: 'Offered',
    verificationStatus: 'Pending Verification',
    aiTrustScore: 91,
    aiFlags: [
      {
        type: 'positive',
        label: 'Clean Document Structure',
        detail: 'Extracted company entity Dreamplug Technologies (Cred) and valid CTC structure.',
      },
      {
        type: 'positive',
        label: 'Standard CTC Breakdown',
        detail: 'Fixed pay is 86.4% of Total CTC.',
      },
      {
        type: 'warning',
        label: 'Awaiting HR Counter-Signature',
        detail: 'Uploaded by candidate; pending cryptographic sign-off from recruiting HR.',
      },
    ],
    consentShared: true,
    hash: 'sha256_cred_8412',
    hmacSignature: '6c7d4fe10a39ecf1c3bd238f498fe3ff608f331554a391038375bbd39b083722',
    issuedBy: 'Candidate Upload (Aarav Sharma)',
    issuedDate: '2026-11-25T14:20:00.000Z',
    expiryDate: '2026-12-20',
    source: 'candidate_uploaded',
    rawDocumentSnippet:
      'CRED (Dreamplug Technologies Pvt Ltd) | Frontend Engineer | Total CTC: ₹22,00,000 | Fixed Base: ₹19,00,000 | Variable: ₹3,00,000.',
  },
  {
    id: 'OT-2026-8413',
    candidateName: 'Sneha Verma',
    candidateEmail: 'sneha.verma@college.edu',
    company: 'Atlassian',
    companyDomain: 'atlassian.com',
    role: 'Software Engineer',
    totalCtc: 3200000,
    fixedPay: 2600000,
    variablePay: 600000,
    offerStatus: 'Accepted',
    verificationStatus: 'Verified',
    aiTrustScore: 99,
    aiFlags: [
      {
        type: 'positive',
        label: 'Official HR Domain Match',
        detail: 'Verified @atlassian.com enterprise signature.',
      },
      {
        type: 'positive',
        label: 'Standard CTC Breakdown',
        detail: 'Fixed base is 81.3% of Total CTC.',
      },
      {
        type: 'positive',
        label: 'Zero Tampering Detected',
        detail: 'PDF metadata and SHA-256 fingerprint verified clean.',
      },
    ],
    consentShared: true,
    hash: 'sha256_atl_8413',
    hmacSignature: 'a3f1e975905fa270eab648c35137aa36c5422147e1faebe99577e87d86578713',
    issuedBy: 'Atlassian University Recruiting (apac-uni@atlassian.com)',
    verifiedBy: 'Atlassian APAC Verification Ledger',
    issuedDate: '2026-11-05T11:00:00.000Z',
    expiryDate: '2026-12-10',
    source: 'hr_issued',
    rawDocumentSnippet:
      'Atlassian India LLP | Software Engineer | Total CTC: ₹32,00,000 | Base Salary: ₹26,00,000 | Annual Bonus: ₹6,00,000.',
  },
  {
    id: 'OT-2026-8414',
    candidateName: 'Rohan Das',
    candidateEmail: 'rohan.das@college.edu',
    company: 'Apex Global Tech (Unverified)',
    companyDomain: 'apexglobal-careers.in',
    role: 'Cloud Architect',
    totalCtc: 4500000,
    fixedPay: 4000000,
    variablePay: 500000,
    offerStatus: 'Offered',
    verificationStatus: 'Rejected',
    aiTrustScore: 28,
    aiFlags: [
      {
        type: 'danger',
        label: 'Blacklisted Domain & Deposit Scam Signal',
        detail: 'Domain apexglobal-careers.in does not match any registered MCA entity.',
      },
      {
        type: 'danger',
        label: 'Suspicious Security Deposit Clause',
        detail: 'Detected demand for ₹15,000 refundable onboarding deposit.',
      },
      {
        type: 'warning',
        label: 'Unrealistic Fresher Package Anomaly',
        detail: '₹45 LPA Cloud Architect offer flagged as 3.4σ outlier for unverified entity.',
      },
    ],
    consentShared: false,
    hash: 'sha256_fake_8414',
    hmacSignature: 'c9d9732807a235a19abe3f6755b9a4c0ff1495595974061e691f13ec8d1b888c',
    issuedBy: 'hr@apexglobal-careers.in',
    verifiedBy: 'TPO Fraud Shield',
    rejectionReason:
      'Fraudulent domain mismatch and ₹15,000 security deposit demand detected. Entity blacklisted.',
    issuedDate: '2026-11-20T16:45:00.000Z',
    expiryDate: '2026-11-30',
    source: 'candidate_uploaded',
    rawDocumentSnippet:
      'Apex Global Tech | Cloud Architect | CTC: ₹45,00,000 | Pay ₹15,000 security deposit before joining.',
  },
];

export const SEED_AUDIT_LOGS: AuditEvent[] = [
  {
    id: 'AUD-101',
    offerId: 'OT-2026-8410',
    timestamp: '2026-11-10T10:15:00.000Z',
    actor: 'Priya Nair (priya.nair@razorpay.com)',
    actorRole: 'HR',
    action: 'Official Offer Issued & Cryptographically Signed',
    details: 'Issued direct verified offer for SDE-1 (Backend) with signature SIG-RZP-2026-IND-9941.',
    type: 'issue',
  },
  {
    id: 'AUD-102',
    offerId: 'OT-2026-8410',
    timestamp: '2026-11-10T10:15:04.000Z',
    actor: 'OfferTrust AI Engine v2.6',
    actorRole: 'AI System',
    action: 'AI Authenticity Verification Passed (98%)',
    details: 'Confirmed domain @razorpay.com, valid CTC ratio, and SHA-256 fingerprint sha256_rzp_8410.',
    type: 'ai',
  },
  {
    id: 'AUD-103',
    offerId: 'OT-2026-8411',
    timestamp: '2026-10-18T09:30:00.000Z',
    actor: 'Aarav Sharma',
    actorRole: 'Candidate',
    action: 'Offer Letter Uploaded',
    details: 'Uploaded Infosys Specialist Programmer offer letter for verification.',
    type: 'upload',
  },
  {
    id: 'AUD-104',
    offerId: 'OT-2026-8411',
    timestamp: '2026-10-18T09:32:00.000Z',
    actor: 'Infosys Campus Verification Desk',
    actorRole: 'HR',
    action: 'Verified & Signed Offer',
    details: 'Counter-signed offer OT-2026-8411 with AI Trust Score 95%.',
    type: 'verify',
  },
  {
    id: 'AUD-105',
    offerId: 'OT-2026-8411',
    timestamp: '2026-10-20T12:00:00.000Z',
    actor: 'Aarav Sharma',
    actorRole: 'Candidate',
    action: 'Offer Status Changed to Accepted',
    details: 'Candidate accepted offer OT-2026-8411 and locked CTC privacy consent.',
    type: 'status',
  },
  {
    id: 'AUD-106',
    offerId: 'OT-2026-8411',
    timestamp: '2026-10-20T12:02:00.000Z',
    actor: 'Aarav Sharma',
    actorRole: 'Candidate',
    action: 'Privacy Consent Locked (Private)',
    details: 'Disabled external HR visibility for CTC compensation breakdown.',
    type: 'consent',
  },
  {
    id: 'AUD-107',
    offerId: 'OT-2026-8412',
    timestamp: '2026-11-25T14:20:00.000Z',
    actor: 'Aarav Sharma',
    actorRole: 'Candidate',
    action: 'Offer Letter Uploaded',
    details: 'Uploaded Cred Frontend Engineer offer letter via Smart OCR.',
    type: 'upload',
  },
  {
    id: 'AUD-108',
    offerId: 'OT-2026-8412',
    timestamp: '2026-11-25T14:20:03.000Z',
    actor: 'OfferTrust AI Engine v2.6',
    actorRole: 'AI System',
    action: 'AI OCR Scanned (91% Trust Score)',
    details: 'Extracted ₹22,00,000 CTC. Queued for HR counter-signature.',
    type: 'ai',
  },
  {
    id: 'AUD-109',
    offerId: 'OT-2026-8413',
    timestamp: '2026-11-05T11:00:00.000Z',
    actor: 'Atlassian University Recruiting',
    actorRole: 'HR',
    action: 'Official Offer Issued & Verified',
    details: 'Issued verified Software Engineer offer to Sneha Verma.',
    type: 'issue',
  },
  {
    id: 'AUD-110',
    offerId: 'OT-2026-8413',
    timestamp: '2026-11-08T17:15:00.000Z',
    actor: 'Sneha Verma',
    actorRole: 'Candidate',
    action: 'Status Updated to Accepted',
    details: 'Candidate accepted Atlassian offer with public compensation consent enabled.',
    type: 'status',
  },
  {
    id: 'AUD-111',
    offerId: 'OT-2026-8414',
    timestamp: '2026-11-20T16:45:00.000Z',
    actor: 'OfferTrust AI Engine v2.6',
    actorRole: 'AI System',
    action: 'AI Fraud Alert Triggered (28% Score)',
    details: 'Detected ₹15,000 deposit demand and unverified domain apexglobal-careers.in.',
    type: 'ai',
  },
  {
    id: 'AUD-112',
    offerId: 'OT-2026-8414',
    timestamp: '2026-11-21T09:10:00.000Z',
    actor: 'TPO Compliance Desk',
    actorRole: 'TPO Admin',
    action: 'Offer Rejected & Entity Blacklisted',
    details: 'Rejected fake offer letter OT-2026-8414 and added Apex Global Tech to public blacklist.',
    type: 'reject',
  },
];

export const SEED_BLACKLIST: BlacklistEntry[] = [
  {
    id: 'BL-2026-01',
    entityName: 'Apex Global Tech',
    entityIdentifier: 'hr@apexglobal-careers.in',
    entityType: 'Company',
    status: 'Blacklisted',
    reason:
      'Issued forged offer letters demanding ₹15,000 security deposit; domain mismatch with official entity.',
    reportedDate: '2026-11-21',
  },
  {
    id: 'BL-2026-02',
    entityName: 'Vikram Patel',
    entityIdentifier: 'vikram.fake@mail.com',
    entityType: 'Candidate',
    status: 'Under Investigation',
    reason: 'Submitted doctored PDF altering CTC from ₹6 LPA to ₹16 LPA.',
    reportedDate: '2026-11-24',
  },
  {
    id: 'BL-2026-03',
    entityName: 'NextGen Softwares',
    entityIdentifier: 'talent@nextgensoftwares.co',
    entityType: 'Company',
    status: 'Appealed',
    reason: 'HR signatory verification failed; company submitted MCA incorporation certificate for appeal.',
    reportedDate: '2026-11-19',
    appealNotes:
      'Attached MCA Certificate of Incorporation (CIN: U72900KA2022PTC161042) and updated corporate DNS TXT record for domain ownership verification.',
    appealSubmittedAt: '2026-11-26',
  },
];

export const SEED_FRAUD_REPORTS: FraudReport[] = [
  {
    id: 'FR-2026-901',
    targetType: 'Company',
    entityNameOrEmail: 'Apex Global Tech (hr@apexglobal-careers.in)',
    offerId: 'OT-2026-8414',
    category: 'Fake Job / Deposit Scam',
    evidenceNotes:
      'Requested ₹15,000 UPI transfer for laptop kit deposit prior to joining; domain registered 4 days ago.',
    reportedBy: 'rohan.das@college.edu',
    reportedAt: '2026-11-20T17:00:00.000Z',
    status: 'Approved & Blacklisted',
    adminNotes: 'Verified scam pattern; permanently blacklisted on public registry.',
  },
  {
    id: 'FR-2026-902',
    targetType: 'Candidate',
    entityNameOrEmail: 'vikram.fake@mail.com',
    category: 'Inflated CTC Claim',
    evidenceNotes:
      'PDF metadata shows Adobe Acrobat font substitution on CTC figure; original company portal confirmed ₹6,00,000 CTC instead of ₹16,00,000.',
    reportedBy: 'tpo.audit@college.edu',
    reportedAt: '2026-11-24T11:30:00.000Z',
    status: 'Under Review',
  },
  {
    id: 'FR-2026-903',
    targetType: 'Company',
    entityNameOrEmail: 'NextGen Softwares',
    category: 'Impersonation',
    evidenceNotes:
      'Initial HR signatory email bounced and lacked valid corporate domain alignment during automated check.',
    reportedBy: 'priya.nair@razorpay.com',
    reportedAt: '2026-11-19T14:15:00.000Z',
    status: 'Under Review',
    adminNotes: 'Entity filed formal appeal with MCA incorporation docs on 26 Nov.',
  },
];

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'NOTIF-01',
    title: 'Offer Pending Verification',
    message: 'Cred offer OT-2026-8412 (₹22,00,000) uploaded by Aarav Sharma is awaiting HR signature.',
    timestamp: '2026-11-25T14:21:00.000Z',
    read: false,
    targetRole: 'all',
    severity: 'warning',
    relatedOfferId: 'OT-2026-8412',
  },
  {
    id: 'NOTIF-02',
    title: 'Official Offer Verified',
    message: 'Razorpay issued & signed offer OT-2026-8410 for SDE-1 (Backend) — AI Trust Score 98%.',
    timestamp: '2026-11-10T10:16:00.000Z',
    read: false,
    targetRole: 'candidate',
    severity: 'success',
    relatedOfferId: 'OT-2026-8410',
  },
  {
    id: 'NOTIF-03',
    title: 'Fraud Alert: Apex Global Tech Blacklisted',
    message: 'Offer OT-2026-8414 rejected due to ₹15,000 security deposit scam and domain mismatch.',
    timestamp: '2026-11-21T09:12:00.000Z',
    read: true,
    targetRole: 'all',
    severity: 'danger',
    relatedOfferId: 'OT-2026-8414',
  },
];

export const SAMPLE_LEGIT_OFFER_TEXT = `OFFICIAL OFFER OF EMPLOYMENT
Swiggy Limited (Bundl Technologies Pvt. Ltd.)
Corporate Domain: careers@swiggy.in | CIN: U74110KA2013PTC096530

Date: November 28, 2026
To: Aarav Sharma (aarav.sharma@college.edu)

Dear Aarav,
We are delighted to extend you an offer for the full-time position of Software Development Engineer - I (Platform) at Swiggy, Bengaluru.

Compensation Structure:
- Total CTC: ₹24,00,000 per annum
- Fixed Base Salary: ₹20,00,000 per annum
- Annual Performance Variable: ₹4,00,000 per annum

Offer Expiry Date: December 22, 2026

Digitally Signed By:
Ananya Deshmukh
Director - University & Early Careers Talent, Swiggy
Verified Signatory ID: SWG-HR-2026-881`;

export const SAMPLE_SUSPICIOUS_OFFER_TEXT = `URGENT OFFER LETTER - APEX GLOBAL TECH
From: recruitment@apexglobal-careers.in

Congratulations! You are selected for Senior Cloud Architect.
Total CTC: ₹42,00,000
Fixed Pay: ₹22,00,000
Variable Bonus: ₹20,00,000

Mandatory Requirement: Please pay a refundable ₹12,500 security deposit via UPI within 24 hours to activate your joining kit and laptop dispatch.`;
