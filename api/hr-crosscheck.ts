import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { Offer } from '../src/types';

export const REDACTED_VALUE = '[REDACTED_BY_CANDIDATE_CONSENT]' as const;

interface CrossCheckRequestBody {
  candidateEmail?: string;
  offers?: Offer[];
  requesterHR?: {
    email?: string;
    company?: string;
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  try {
    const body = (req.body || {}) as CrossCheckRequestBody;
    const candidateEmail = (body.candidateEmail || '').trim().toLowerCase();
    const inputOffers = Array.isArray(body.offers) ? body.offers : [];

    if (!candidateEmail) {
      return res.status(400).json({ error: 'candidateEmail is required.' });
    }

    const matchingOffers = inputOffers.filter(
      (o) =>
        o.candidateEmail.trim().toLowerCase() === candidateEmail &&
        o.verificationStatus !== 'Rejected'
    );

    const sanitizedOffers = matchingOffers.map((offer) => {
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

      // ZERO-TRUST SERVER REDACTION: Never transmit sensitive CTC/company figures when consentShared is false
      return {
        id: offer.id,
        candidateEmail: offer.candidateEmail,
        company: REDACTED_VALUE,
        role: REDACTED_VALUE,
        totalCtc: REDACTED_VALUE,
        fixedPay: REDACTED_VALUE,
        variablePay: REDACTED_VALUE,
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

    const verifiedCount = matchingOffers.filter((o) => o.verificationStatus === 'Verified').length;
    const redactedCount = sanitizedOffers.filter((o) => !o.consentShared).length;

    return res.status(200).json({
      candidateEmail,
      requesterCompany: body.requesterHR?.company || 'Verified HR Portal',
      zeroTrustPolicy: 'STRICT_CONSENT_REDACTION_ACTIVE',
      executionMode: 'serverless',
      serverTimestamp: new Date().toISOString(),
      totalActiveCount: sanitizedOffers.length,
      totalVerifiedCount: verifiedCount,
      redactedCount,
      offers: sanitizedOffers,
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Zero-trust HR cross-check failed',
      detail: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
