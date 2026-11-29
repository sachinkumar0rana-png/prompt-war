import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  computeServerHmacSignature,
  verifyServerHmacSignature,
  type CanonicalSignaturePayload,
} from './_lib/cryptoAndOcr';

interface VerifySignatureBody {
  action?: 'verify' | 'sign';
  offer?: CanonicalSignaturePayload & { hmacSignature?: string };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  try {
    const body = (req.body || {}) as VerifySignatureBody;
    const offer = body.offer;

    if (
      !offer ||
      !offer.id ||
      !offer.candidateEmail ||
      !offer.company ||
      !offer.role ||
      !offer.hash
    ) {
      return res.status(400).json({ error: 'Missing required canonical offer fields for HMAC verification.' });
    }

    const canonicalPayloadObj: CanonicalSignaturePayload = {
      id: offer.id,
      candidateEmail: offer.candidateEmail,
      company: offer.company,
      role: offer.role,
      totalCtc: Number(offer.totalCtc) || 0,
      fixedPay: Number(offer.fixedPay) || 0,
      variablePay: Number(offer.variablePay) || 0,
      hash: offer.hash,
    };

    if (body.action === 'sign') {
      const hmacSignature = computeServerHmacSignature(canonicalPayloadObj);
      return res.status(200).json({
        offerId: offer.id,
        hmacSignature,
        signedAt: new Date().toISOString(),
        algorithm: 'HMAC-SHA256',
        executionMode: 'serverless',
      });
    }

    const providedSignature = offer.hmacSignature || '';
    const verification = verifyServerHmacSignature(canonicalPayloadObj, providedSignature);

    return res.status(200).json({
      offerId: offer.id,
      authentic: verification.authentic,
      algorithm: 'HMAC-SHA256',
      expectedSignaturePreview: `${verification.expectedSignature.slice(0, 12)}...${verification.expectedSignature.slice(-8)}`,
      providedSignaturePreview: providedSignature
        ? `${providedSignature.slice(0, 12)}...${providedSignature.slice(-8)}`
        : 'NONE',
      verifiedAt: new Date().toISOString(),
      executionMode: 'serverless',
      message: verification.authentic
        ? 'HMAC-SHA256 Signature Authentic — Zero Tampering Detected'
        : 'Cryptographic Mismatch — Document fields or signature were altered',
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Signature verification failed',
      detail: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
