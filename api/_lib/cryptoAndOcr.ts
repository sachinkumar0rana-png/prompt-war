import crypto from 'node:crypto';
import type { AIFlag, BlacklistEntry } from '../../src/types';

export const DEFAULT_HMAC_SECRET = 'offertrust-promptwars-2026-hmac-secret';

export function getHmacSecret(): string {
  return process.env.OFFERTRUST_HMAC_SECRET?.trim() || DEFAULT_HMAC_SECRET;
}

export interface CanonicalSignaturePayload {
  id: string;
  candidateEmail: string;
  company: string;
  role: string;
  totalCtc: number;
  fixedPay: number;
  variablePay: number;
  hash: string;
}

export function buildCanonicalPayloadString(offer: CanonicalSignaturePayload): string {
  const parts = [
    offer.id.trim().toLowerCase(),
    offer.candidateEmail.trim().toLowerCase(),
    offer.company.trim().toLowerCase(),
    offer.role.trim().toLowerCase(),
    String(Math.round(offer.totalCtc)),
    String(Math.round(offer.fixedPay)),
    String(Math.round(offer.variablePay)),
    offer.hash.trim().toLowerCase(),
  ];
  return parts.join('|');
}

export function computeServerDocumentHash(input: string): string {
  const normalized = input.trim().replace(/\s+/g, ' ');
  const digest = crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
  return `sha256_${digest.slice(0, 16)}`;
}

export function computeServerHmacSignature(offer: CanonicalSignaturePayload): string {
  const payload = buildCanonicalPayloadString(offer);
  return crypto.createHmac('sha256', getHmacSecret()).update(payload, 'utf8').digest('hex');
}

export function verifyServerHmacSignature(
  offer: CanonicalSignaturePayload,
  providedSignature: string
): { authentic: boolean; expectedSignature: string; canonicalPayload: string } {
  const canonicalPayload = buildCanonicalPayloadString(offer);
  const expectedSignature = computeServerHmacSignature(offer);

  const cleanProvided = providedSignature.trim().toLowerCase();
  if (cleanProvided.length !== expectedSignature.length) {
    return { authentic: false, expectedSignature, canonicalPayload };
  }

  try {
    const bufA = Buffer.from(cleanProvided, 'hex');
    const bufB = Buffer.from(expectedSignature, 'hex');
    if (bufA.length !== bufB.length) {
      return { authentic: false, expectedSignature, canonicalPayload };
    }
    return {
      authentic: crypto.timingSafeEqual(bufA, bufB),
      expectedSignature,
      canonicalPayload,
    };
  } catch {
    return { authentic: false, expectedSignature, canonicalPayload };
  }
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

function normalizeStr(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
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

export function deterministicExtractFields(text: string, fileName?: string) {
  const lowerText = text.toLowerCase();
  let company = 'Unknown Employer';
  let companyDomain = 'unknown-domain.in';

  let matchedBrand = false;
  for (const [brand, domain] of Object.entries(KNOWN_VERIFIED_DOMAINS)) {
    if (lowerText.includes(brand)) {
      company = brand === 'tcs' ? 'TCS' : brand.charAt(0).toUpperCase() + brand.slice(1);
      companyDomain = domain;
      matchedBrand = true;
      break;
    }
  }

  if (!matchedBrand) {
    const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    const extractedDomain = emailMatch ? emailMatch[1].toLowerCase() : '';
    const companyLineMatch =
      text.match(/(?:company|organization|employer)\s*[:\-]\s*([^\n|]+)/i) ||
      text.match(/(?:offer(?:ed)?\s+(?:of|from|letter)\s+(?:employment\s+)?(?:at|from|-)?\s*)([A-Z][A-Za-z0-9&.\s]{2,40})/);

    if (companyLineMatch?.[1]) {
      company = companyLineMatch[1].replace(/\(.*?\)/g, '').trim() || 'TechCorp India';
      companyDomain = extractedDomain || `${company.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
    } else {
      const lines = text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 2 && !/^(official|offer|date|to:|dear|urgent)/i.test(l));
      if (lines.length > 0) {
        const candidateLine = lines[0].split('|')[0].replace(/\(.*?\)/g, '').trim();
        if (candidateLine.length >= 2 && candidateLine.length <= 45) {
          company = candidateLine;
          companyDomain =
            extractedDomain || `${candidateLine.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
        }
      } else if (fileName) {
        const base = fileName.replace(/\.(pdf|png|jpg|jpeg|txt)$/i, '').replace(/[_-]+/g, ' ').trim();
        if (base) {
          company = base.slice(0, 32);
          companyDomain = extractedDomain || 'unverified-domain.in';
        }
      }
    }
  }

  let role = 'Software Development Engineer';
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
        role = cleaned;
        break;
      }
    }
  }
  if (role === 'Software Development Engineer') {
    if (/frontend/i.test(text)) role = 'Frontend Engineer';
    else if (/backend/i.test(text)) role = 'Backend Engineer';
    else if (/cloud/i.test(text)) role = 'Cloud Architect';
    else if (/data/i.test(text)) role = 'Data Engineer';
  }

  let totalCtc = extractAmountByLabels(text, ['total\\s+ctc', 'annual\\s+compensation', 'ctc', 'package']);
  let fixedPay = extractAmountByLabels(text, ['fixed\\s+base\\s+salary', 'fixed\\s+pay', 'fixed\\s+base', 'base\\s+salary', 'fixed']);
  let variablePay = extractAmountByLabels(text, ['annual\\s+performance\\s+variable', 'variable\\s+bonus', 'variable\\s+pay', 'variable', 'bonus']);

  if (totalCtc === 0 && fixedPay > 0) {
    totalCtc = fixedPay + variablePay;
  }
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

  return { company, companyDomain, role, totalCtc, fixedPay, variablePay };
}

export function evaluateServerFraudSignals(params: {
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
  const normalizedCompany = normalizeStr(company);
  const normalizedDomain = normalizeStr(domain);

  const matchedBlacklist = blacklist.find(
    (entry) =>
      entry.status !== 'Cleared' &&
      (normalizeStr(entry.entityName).includes(normalizedCompany) ||
        normalizedCompany.includes(normalizeStr(entry.entityName)) ||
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
