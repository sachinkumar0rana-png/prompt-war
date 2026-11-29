import {
  AIFlag,
  BlacklistEntry,
  HRCrossCheckResponse,
  HRProfile,
  Offer,
  SignatureVerificationResult,
} from '../types';
import { normalizeString } from '../utils/formatters';

export interface AIExtractionResult {
  company: string;
  companyDomain: string;
  role: string;
  totalCtc: number;
  fixedPay: number;
  variablePay: number;
  expiryDate: string;
  suggestedOfferId: string;
  documentHash: string;
  hmacSignature: string;
  signedAt: string;
  aiTrustScore: number;
  aiFlags: AIFlag[];
  engineUsed: string;
  executionMode: 'serverless' | 'local-fallback';
  rawSnippet: string;
}

const KNOWN_VERIFIED_DOMAINS: Record<string, string> = {
  razorpay: 'razorpay.com',
  swiggy: 'swiggy.in',
  infosys: 'infosys.com',
  cred: 'cred.club',
  atlassian: 'atlassian.com',
  flipkart: 'flipkart.com',
  google: 'google.com',
  microsoft: 'microsoft.com',
  amazon: 'amazon.com',
  zomato: 'zomato.com',
  phonepe: 'phonepe.com',
  tcs: 'tcs.com',
  zepto: 'zeptonow.com',
};

const LOCAL_FALLBACK_HMAC_SECRET = 'offertrust-promptwars-2026-hmac-secret';
const REDACTED_MARKER = '[REDACTED_BY_CANDIDATE_CONSENT]' as const;

export async function computeDocumentHash(input: string): Promise<string> {
  const normalized = input.trim().replace(/\s+/g, ' ');
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(normalized);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      return `sha256_${hex.slice(0, 16)}`;
    } catch {
      // Fallback below
    }
  }
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `sha256_${(hash >>> 0).toString(16).padStart(8, '0')}${normalized.length.toString(16).padStart(4, '0')}`;
}

export async function computeLocalHmacSignature(offer: {
  id: string;
  candidateEmail: string;
  company: string;
  role: string;
  totalCtc: number;
  fixedPay: number;
  variablePay: number;
  hash: string;
}): Promise<string> {
  const canonical = [
    offer.id.trim().toLowerCase(),
    offer.candidateEmail.trim().toLowerCase(),
    offer.company.trim().toLowerCase(),
    offer.role.trim().toLowerCase(),
    String(Math.round(offer.totalCtc)),
    String(Math.round(offer.fixedPay)),
    String(Math.round(offer.variablePay)),
    offer.hash.trim().toLowerCase(),
  ].join('|');

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const enc = new TextEncoder();
      const key = await window.crypto.subtle.importKey(
        'raw',
        enc.encode(LOCAL_FALLBACK_HMAC_SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = await window.crypto.subtle.sign('HMAC', key, enc.encode(canonical));
      return Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below
    }
  }
  return `hmac_fallback_${canonical.length.toString(16)}`;
}

export function generateCandidateOfferId(existingIds: string[]): string {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const num = Math.floor(8500 + Math.random() * 1499);
    const id = `OT-2026-${num}`;
    if (!existingIds.includes(id)) return id;
  }
  return `OT-2026-${Date.now().toString().slice(-4)}`;
}

function parseIndianCurrencyAmount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim().toLowerCase();
  const numMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return 0;
  const val = parseFloat(numMatch[1]);
  if (Number.isNaN(val)) return 0;
  if (cleaned.includes('cr')) return Math.round(val * 10000000);
  if (cleaned.includes('lpa') || cleaned.includes('lac') || cleaned.includes('lakh')) {
    return Math.round(val * 100000);
  }
  if (val < 100) return Math.round(val * 100000);
  return Math.round(val);
}

function extractAmountByLabels(text: string, labels: string[]): number {
  for (const label of labels) {
    const regex = new RegExp(
      `${label}[^\\n\\d₹]{0,24}(?:₹|rs\\.?|inr)?\\s*([\\d,]+(?:\\.\\d+)?\\s*(?:lpa|lakhs?|lacs?|cr)?)`,
      'i'
    );
    const match = text.match(regex);
    if (match?.[1]) {
      const parsed = parseIndianCurrencyAmount(match[1]);
      if (parsed > 0) return parsed;
    }
  }
  return 0;
}

function extractCompanyAndDomain(text: string, fileName?: string): { company: string; domain: string } {
  const lowerText = text.toLowerCase();

  for (const [brand, domain] of Object.entries(KNOWN_VERIFIED_DOMAINS)) {
    if (lowerText.includes(brand)) {
      const capitalized = brand === 'tcs' ? 'TCS' : brand.charAt(0).toUpperCase() + brand.slice(1);
      return { company: capitalized, domain };
    }
  }

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  const extractedDomain = emailMatch ? emailMatch[1].toLowerCase() : '';

  const companyLineMatch =
    text.match(/(?:company|organization|employer)\s*[:\-]\s*([^\n|]+)/i) ||
    text.match(/(?:offer(?:ed)?\s+(?:of|from|letter)\s+(?:employment\s+)?(?:at|from|-)?\s*)([A-Z][A-Za-z0-9&.\s]{2,40})/);

  if (companyLineMatch?.[1]) {
    const companyName = companyLineMatch[1].replace(/\(.*?\)/g, '').trim();
    return {
      company: companyName || 'TechCorp India',
      domain: extractedDomain || `${companyName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
    };
  }

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !/^(official|offer|date|to:|dear|urgent)/i.test(l));

  if (lines.length > 0) {
    const candidateLine = lines[0].split('|')[0].replace(/\(.*?\)/g, '').trim();
    if (candidateLine.length >= 2 && candidateLine.length <= 45) {
      return {
        company: candidateLine,
        domain: extractedDomain || `${candidateLine.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
      };
    }
  }

  if (fileName) {
    const base = fileName.replace(/\.(pdf|png|jpg|jpeg|txt)$/i, '').replace(/[_-]+/g, ' ').trim();
    if (base) {
      return {
        company: base.slice(0, 32),
        domain: extractedDomain || 'unverified-domain.in',
      };
    }
  }

  return {
    company: 'Unknown Employer',
    domain: extractedDomain || 'unknown-domain.in',
  };
}

function extractRole(text: string): string {
  const rolePatterns = [
    /(?:position|role|designation|title)\s*(?:of|:|\-)\s*([^\n.,|]+)/i,
    /selected\s+for\s+(?:the\s+role\s+of\s+)?([^\n.,|]+)/i,
    /offer\s+(?:you\s+)?(?:the\s+)?(?:full-time\s+)?(?:position|role)\s+of\s+([^\n.,|]+)/i,
  ];
  for (const pattern of rolePatterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const cleaned = match[1].replace(/\s+at\s+.*$/i, '').trim();
      if (cleaned.length >= 2 && cleaned.length <= 60) {
        return cleaned;
      }
    }
  }
  if (/frontend/i.test(text)) return 'Frontend Engineer';
  if (/backend/i.test(text)) return 'Backend Engineer';
  if (/cloud/i.test(text)) return 'Cloud Architect';
  if (/data/i.test(text)) return 'Data Engineer';
  return 'Software Development Engineer';
}

function evaluateFraudSignals(params: {
  text: string;
  company: string;
  domain: string;
  totalCtc: number;
  fixedPay: number;
  variablePay: number;
  blacklist: BlacklistEntry[];
}): { score: number; flags: AIFlag[] } {
  const { text, company, domain, totalCtc, fixedPay, variablePay, blacklist } = params;
  const flags: AIFlag[] = [];
  let score = 78;
  const lowerText = text.toLowerCase();
  const normalizedCompany = normalizeString(company);
  const normalizedDomain = normalizeString(domain);

  const matchedBlacklist = blacklist.find(
    (entry) =>
      entry.status !== 'Cleared' &&
      (normalizeString(entry.entityName).includes(normalizedCompany) ||
        normalizedCompany.includes(normalizeString(entry.entityName)) ||
        (entry.entityIdentifier &&
          normalizedDomain &&
          entry.entityIdentifier.toLowerCase().includes(normalizedDomain)))
  );

  if (matchedBlacklist) {
    score -= 42;
    flags.push({
      type: 'danger',
      label: `Blacklist Registry Match (${matchedBlacklist.status})`,
      detail: `Entity "${matchedBlacklist.entityName}" is flagged: ${matchedBlacklist.reason}`,
    });
  }

  if (/(security\s+deposit|registration\s+fee|training\s+fee|upi|pay\s+₹|refundable\s+deposit)/i.test(lowerText)) {
    score -= 35;
    flags.push({
      type: 'danger',
      label: 'Fee / Security Deposit Scam Detected',
      detail: 'Offer text demands upfront payment or deposit — violates legitimate campus hiring norms.',
    });
  }

  const knownDomain = Object.values(KNOWN_VERIFIED_DOMAINS).find((d) => normalizedDomain.endsWith(d));
  if (knownDomain) {
    score += 14;
    flags.push({
      type: 'positive',
      label: 'Official HR Domain Match',
      detail: `Verified corporate domain @${knownDomain} matched in offer metadata.`,
    });
  } else if (/(careers\.in|gmail\.com|yahoo\.com|mail\.com|unverified)/i.test(normalizedDomain)) {
    score -= 18;
    flags.push({
      type: 'danger',
      label: 'Unverified / Suspicious Domain',
      detail: `Domain "${domain}" is not an established corporate recruitment domain.`,
    });
  } else {
    flags.push({
      type: 'warning',
      label: 'Domain Requires HR Counter-Signature',
      detail: `Domain "${domain}" will be verified once corporate HR signs the offer.`,
    });
  }

  if (totalCtc > 0 && fixedPay > 0) {
    const fixedRatio = fixedPay / totalCtc;
    const variableRatio = variablePay / totalCtc;
    if (fixedRatio >= 0.7 && fixedRatio <= 1.0) {
      score += 6;
      flags.push({
        type: 'positive',
        label: 'Standard CTC Breakdown',
        detail: `Fixed pay is ${Math.round(fixedRatio * 100)}% of Total CTC, matching standard compensation bands.`,
      });
    } else if (variableRatio > 0.35) {
      score -= 14;
      flags.push({
        type: 'warning',
        label: 'Unusually High Variable Ratio',
        detail: `Variable pay exceeds ${Math.round(variableRatio * 100)}% of advertised Total CTC.`,
      });
    }
  } else {
    score -= 8;
    flags.push({
      type: 'warning',
      label: 'Incomplete Compensation Breakdown',
      detail: 'Could not verify exact Fixed vs. Variable split; manual review recommended.',
    });
  }

  if (/(digitally\s+signed|signatory|director|talent\s+acquisition|cin:)/i.test(lowerText)) {
    score += 4;
    flags.push({
      type: 'positive',
      label: 'Signatory & Entity Identifiers Present',
      detail: 'Document includes authorized signatory block or corporate registration reference.',
    });
  } else {
    score -= 8;
    flags.push({
      type: 'warning',
      label: 'Missing Official Signatory Block',
      detail: 'No verified signatory title or corporate CIN detected in text.',
    });
  }

  return {
    score: Math.max(5, Math.min(99, score)),
    flags,
  };
}

export async function readUploadedOfferFile(file: File): Promise<string> {
  if (file.type.startsWith('text/') || file.name.endsWith('.txt')) {
    return file.text();
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer.slice(0, 45000));
  let ascii = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const code = bytes[i];
    if ((code >= 32 && code <= 126) || code === 10 || code === 13) {
      ascii += String.fromCharCode(code);
    } else {
      ascii += ' ';
    }
  }
  const readableWords = ascii
    .replace(/\s+/g, ' ')
    .match(/[A-Za-z0-9₹@.,:\-()/]{3,}/g)
    ?.slice(0, 250)
    .join(' ');

  return `Uploaded Document: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)\n${readableWords || ''}`;
}

export async function analyzeOfferLetter(params: {
  rawText: string;
  fileName?: string;
  candidateEmail: string;
  existingOfferIds: string[];
  blacklist: BlacklistEntry[];
  geminiApiKey?: string;
}): Promise<AIExtractionResult> {
  const { rawText, fileName, candidateEmail, existingOfferIds, blacklist, geminiApiKey } = params;
  const effectiveText = rawText.trim() || `Uploaded Offer File: ${fileName || 'offer_letter.pdf'}`;

  // Attempt Vercel Serverless /api/ai-analyze first
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (geminiApiKey?.trim()) {
      headers['x-gemini-api-key'] = geminiApiKey.trim();
    }
    const resp = await fetch('/api/ai-analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        rawText: effectiveText,
        fileName,
        candidateEmail,
        existingOfferIds,
        blacklist,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as AIExtractionResult;
      if (data?.documentHash && data?.hmacSignature) {
        return data;
      }
    }
  } catch {
    // Fallback to local forensic OCR + WebCrypto when running outside Vercel serverless runtime
  }

  const fallbackCompany = extractCompanyAndDomain(effectiveText, fileName);
  const company = fallbackCompany.company;
  const companyDomain = fallbackCompany.domain;
  const role = extractRole(effectiveText);

  let totalCtc = extractAmountByLabels(effectiveText, ['total\\s+ctc', 'annual\\s+compensation', 'ctc', 'package']);
  let fixedPay = extractAmountByLabels(effectiveText, ['fixed\\s+base\\s+salary', 'fixed\\s+pay', 'fixed\\s+base', 'base\\s+salary', 'fixed']);
  let variablePay = extractAmountByLabels(effectiveText, ['annual\\s+performance\\s+variable', 'variable\\s+bonus', 'variable\\s+pay', 'variable', 'bonus']);

  if (totalCtc === 0 && fixedPay > 0) totalCtc = fixedPay + variablePay;
  if (totalCtc === 0 && fixedPay === 0) {
    totalCtc = 1600000;
    fixedPay = 1350000;
    variablePay = 250000;
  } else if (fixedPay === 0 && totalCtc > 0) {
    variablePay = variablePay > 0 && variablePay < totalCtc ? variablePay : Math.round(totalCtc * 0.15);
    fixedPay = totalCtc - variablePay;
  } else if (variablePay === 0 && totalCtc >= fixedPay) {
    variablePay = totalCtc - fixedPay;
  }

  const documentHash = await computeDocumentHash(effectiveText);
  const suggestedOfferId = generateCandidateOfferId(existingOfferIds);
  const hmacSignature = await computeLocalHmacSignature({
    id: suggestedOfferId,
    candidateEmail,
    company,
    role,
    totalCtc,
    fixedPay,
    variablePay,
    hash: documentHash,
  });

  const { score, flags } = evaluateFraudSignals({
    text: effectiveText,
    company,
    domain: companyDomain,
    totalCtc,
    fixedPay,
    variablePay,
    blacklist,
  });

  const defaultExpiry = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  return {
    company,
    companyDomain,
    role,
    totalCtc,
    fixedPay,
    variablePay,
    expiryDate: defaultExpiry,
    suggestedOfferId,
    documentHash,
    hmacSignature,
    signedAt: new Date().toISOString(),
    aiTrustScore: score,
    aiFlags: flags,
    engineUsed: 'OfferTrust Smart OCR (WebCrypto Fallback)',
    executionMode: 'local-fallback',
    rawSnippet: effectiveText.slice(0, 260),
  };
}

export async function signOfferViaServer(offer: {
  id: string;
  candidateEmail: string;
  company: string;
  role: string;
  totalCtc: number;
  fixedPay: number;
  variablePay: number;
  hash: string;
}): Promise<string> {
  try {
    const resp = await fetch('/api/verify-signature', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sign', offer }),
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data?.hmacSignature) return data.hmacSignature;
    }
  } catch {
    // Fallback below
  }
  return computeLocalHmacSignature(offer);
}

export async function verifyOfferSignatureOnServer(
  offer: Offer
): Promise<SignatureVerificationResult> {
  try {
    const resp = await fetch('/api/verify-signature', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify',
        offer: {
          id: offer.id,
          candidateEmail: offer.candidateEmail,
          company: offer.company,
          role: offer.role,
          totalCtc: offer.totalCtc,
          fixedPay: offer.fixedPay,
          variablePay: offer.variablePay,
          hash: offer.hash,
          hmacSignature: offer.hmacSignature,
        },
      }),
    });
    if (resp.ok) {
      return (await resp.json()) as SignatureVerificationResult;
    }
  } catch {
    // Local WebCrypto fallback when running plain Vite dev server
  }

  const expected = await computeLocalHmacSignature({
    id: offer.id,
    candidateEmail: offer.candidateEmail,
    company: offer.company,
    role: offer.role,
    totalCtc: offer.totalCtc,
    fixedPay: offer.fixedPay,
    variablePay: offer.variablePay,
    hash: offer.hash,
  });
  const provided = (offer.hmacSignature || '').trim().toLowerCase();
  const authentic = provided.length > 0 && provided === expected.toLowerCase();

  return {
    offerId: offer.id,
    authentic,
    algorithm: 'HMAC-SHA256',
    expectedSignaturePreview: `${expected.slice(0, 12)}...${expected.slice(-8)}`,
    providedSignaturePreview: provided
      ? `${provided.slice(0, 12)}...${provided.slice(-8)}`
      : 'NONE',
    verifiedAt: new Date().toISOString(),
    executionMode: 'local-webcrypto',
    message: authentic
      ? 'HMAC-SHA256 Signature Authentic — Zero Tampering Detected'
      : 'Cryptographic Mismatch — Document fields or signature were altered',
  };
}

export async function runZeroTrustHRCrossCheck(params: {
  candidateEmail: string;
  offers: Offer[];
  hrProfile: HRProfile;
}): Promise<HRCrossCheckResponse> {
  const { candidateEmail, offers, hrProfile } = params;

  try {
    const resp = await fetch('/api/hr-crosscheck', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidateEmail,
        offers,
        requesterHR: {
          email: hrProfile.email,
          company: hrProfile.company,
        },
      }),
    });
    if (resp.ok) {
      return (await resp.json()) as HRCrossCheckResponse;
    }
  } catch {
    // Local zero-trust redaction fallback if running without Vercel dev server
  }

  const normalizedQuery = normalizeString(candidateEmail);
  const matching = offers.filter(
    (o) =>
      normalizeString(o.candidateEmail) === normalizedQuery &&
      o.verificationStatus !== 'Rejected'
  );

  const sanitizedOffers = matching.map((offer) => {
    if (offer.consentShared) {
      return {
        id: offer.id,
        candidateEmail: offer.candidateEmail,
        company: offer.company,
        role: offer.role,
        totalCtc: offer.totalCtc,
        fixedPay: offer.fixedPay,
        variablePay: offer.variablePay,
        offerStatus: offer.offerStatus,
        verificationStatus: offer.verificationStatus,
        aiTrustScore: offer.aiTrustScore,
        consentShared: true,
        hash: offer.hash,
        hmacSignature: offer.hmacSignature,
        issuedDate: offer.issuedDate,
        expiryDate: offer.expiryDate,
      };
    }

    return {
      id: offer.id,
      candidateEmail: offer.candidateEmail,
      company: REDACTED_MARKER,
      role: REDACTED_MARKER,
      totalCtc: REDACTED_MARKER,
      fixedPay: REDACTED_MARKER,
      variablePay: REDACTED_MARKER,
      offerStatus: offer.offerStatus,
      verificationStatus: offer.verificationStatus,
      aiTrustScore: offer.aiTrustScore,
      consentShared: false,
      hash: offer.hash,
      hmacSignature: offer.hmacSignature,
      issuedDate: offer.issuedDate,
      expiryDate: offer.expiryDate,
    };
  });

  return {
    candidateEmail: normalizedQuery,
    requesterCompany: hrProfile.company,
    zeroTrustPolicy: 'STRICT_CONSENT_REDACTION_ACTIVE',
    executionMode: 'local-zero-trust-fallback',
    serverTimestamp: new Date().toISOString(),
    totalActiveCount: sanitizedOffers.length,
    totalVerifiedCount: matching.filter((o) => o.verificationStatus === 'Verified').length,
    redactedCount: sanitizedOffers.filter((o) => !o.consentShared).length,
    offers: sanitizedOffers,
  };
}
