import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';
import type { BlacklistEntry } from '../src/types';
import {
  computeServerDocumentHash,
  computeServerHmacSignature,
  deterministicExtractFields,
  evaluateServerFraudSignals,
} from './_lib/cryptoAndOcr';

interface AnalyzeRequestBody {
  rawText?: string;
  fileName?: string;
  candidateEmail?: string;
  existingOfferIds?: string[];
  blacklist?: BlacklistEntry[];
}

function generateOfferId(existingIds: string[]): string {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const num = Math.floor(8500 + Math.random() * 1499);
    const id = `OT-2026-${num}`;
    if (!existingIds.includes(id)) return id;
  }
  return `OT-2026-${Date.now().toString().slice(-4)}`;
}

async function runGeminiForensicExtraction(
  text: string,
  apiKey: string
): Promise<{
  company?: string;
  companyDomain?: string;
  role?: string;
  totalCtc?: number;
  fixedPay?: number;
  variablePay?: number;
  modelUsed?: string;
} | null> {
  if (!apiKey.trim()) return null;
  const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `You are OfferTrust Forensic OCR. Extract structured recruitment offer fields from this offer letter text as JSON with exact keys:
- company (string)
- companyDomain (string, corporate email/website domain)
- role (string)
- totalCtc (number in INR)
- fixedPay (number in INR)
- variablePay (number in INR)
Return ONLY valid JSON.

Text:
${text.slice(0, 5000)}`,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    });

    const rawJson = response.text;
    if (!rawJson) return null;
    const parsed = JSON.parse(rawJson);
    return {
      company: typeof parsed.company === 'string' ? parsed.company : undefined,
      companyDomain: typeof parsed.companyDomain === 'string' ? parsed.companyDomain : undefined,
      role: typeof parsed.role === 'string' ? parsed.role : undefined,
      totalCtc: typeof parsed.totalCtc === 'number' ? parsed.totalCtc : undefined,
      fixedPay: typeof parsed.fixedPay === 'number' ? parsed.fixedPay : undefined,
      variablePay: typeof parsed.variablePay === 'number' ? parsed.variablePay : undefined,
      modelUsed: modelName,
    };
  } catch {
    return null;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  try {
    const body = (req.body || {}) as AnalyzeRequestBody;
    const rawText = (body.rawText || '').trim();
    const fileName = body.fileName;
    const candidateEmail = body.candidateEmail || 'aarav.sharma@college.edu';
    const existingOfferIds = Array.isArray(body.existingOfferIds) ? body.existingOfferIds : [];
    const blacklist = Array.isArray(body.blacklist) ? body.blacklist : [];

    const effectiveText = rawText || `Uploaded Offer File: ${fileName || 'offer_letter.pdf'}`;
    const headerApiKey =
      typeof req.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'] : '';
    const apiKey = process.env.GEMINI_API_KEY || headerApiKey;

    const geminiResult = apiKey ? await runGeminiForensicExtraction(effectiveText, apiKey) : null;
    const fallback = deterministicExtractFields(effectiveText, fileName);

    const company = geminiResult?.company || fallback.company;
    const companyDomain = geminiResult?.companyDomain || fallback.companyDomain;
    const role = geminiResult?.role || fallback.role;
    const totalCtc = geminiResult?.totalCtc || fallback.totalCtc;
    const fixedPay = geminiResult?.fixedPay || fallback.fixedPay;
    const variablePay = geminiResult?.variablePay ?? fallback.variablePay;

    const suggestedOfferId = generateOfferId(existingOfferIds);
    const documentHash = computeServerDocumentHash(effectiveText);
    const hmacSignature = computeServerHmacSignature({
      id: suggestedOfferId,
      candidateEmail,
      company,
      role,
      totalCtc,
      fixedPay,
      variablePay,
      hash: documentHash,
    });

    const { score, flags } = evaluateServerFraudSignals({
      text: effectiveText,
      company,
      domain: companyDomain,
      totalCtc,
      fixedPay,
      variablePay,
      blacklist,
    });

    const expiryDate = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    return res.status(200).json({
      company,
      companyDomain,
      role,
      totalCtc,
      fixedPay,
      variablePay,
      expiryDate,
      suggestedOfferId,
      documentHash,
      hmacSignature,
      signedAt: new Date().toISOString(),
      aiTrustScore: score,
      aiFlags: flags,
      engineUsed: geminiResult
        ? `Vercel Serverless (${geminiResult.modelUsed || 'Gemini'})`
        : 'Vercel Serverless (Forensic OCR Fallback)',
      executionMode: 'serverless',
      rawSnippet: effectiveText.slice(0, 260),
    });
  } catch (error) {
    return res.status(500).json({
      error: 'AI analysis failed on server',
      detail: error instanceof Error ? error.message : 'Unknown server error',
    });
  }
}
