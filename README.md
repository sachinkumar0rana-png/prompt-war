# OfferTrust — Zero-Trust Verified Recruitment Offer Portal

![PromptWars 2026](https://img.shields.io/badge/PromptWars-2026-10B981?style=for-the-badge)
![Vercel Serverless](https://img.shields.io/badge/Vercel-Serverless_Ready-0F172A?style=for-the-badge&logo=vercel)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript)
![Zero-Trust](https://img.shields.io/badge/Security-HMAC--SHA256_%2B_RLS-EF4444?style=for-the-badge)

**OfferTrust** is a transparent, cryptographically verifiable recruitment offer verification and campus placement governance platform built for **PromptWars 2026**. It eliminates forged offer letters, upfront-deposit job scams, silent offer hoarding, and unauthorized salary leaks using server-side **HMAC-SHA256** credential signing, **AI Forensic OCR**, and **Zero-Trust Consent Redaction**.

---

## Problem Statement

Campus and early-career tech hiring suffers from a 4-way trust deficit:
1. **Fake Offers & Deposit Scams:** Bad actors issue forged offer letters from lookalike domains demanding security deposits.
2. **Doctored CTC PDFs:** Candidates occasionally alter PDF compensation figures before uploading offers to placement portals.
3. **Privacy Leaks During Cross-Checks:** Recruiting HRs need to know if a candidate holds competing offers, yet candidates deserve control over disclosing private CTC numbers.
4. **Opaque Placement Telemetry:** Students and TPOs lack verified, Zero-PII benchmarks for Fixed vs. Variable pay and offer acceptance rates.

---

## Zero-Trust Architecture

```mermaid
flowchart LR
    U["Candidate / HR / TPO Browser (React + TS)"] -->|POST /api/ai-analyze| AI["Vercel Serverless: AI Forensic OCR"]
    AI -->|"@google/genai + Deterministic Shield"| SIG["SHA-256 Hash + HMAC-SHA256 Seal"]
    U -->|POST /api/verify-signature| VER["Vercel Serverless: Timing-Safe HMAC Verifier"]
    U -->|POST /api/hr-crosscheck| ZT["Vercel Serverless: Consent Redaction Gate"]
    ZT -->|"consentShared = false -> [REDACTED_BY_CANDIDATE_CONSENT]"| U
    U <-->|"Plug-and-Play Adapter"| DB["Supabase PostgreSQL (RLS) / LocalStorage"]
```

---

## Core Modules & Capabilities

| Module | Key Capabilities |
| :--- | :--- |
| **Candidate Portal** | Upload PDF/Image or paste offer text, run animated 4-step **AI Forensic Scanning Pipeline**, block duplicates by SHA-256 hash or `(email + company + role)`, manage offer status (`Offered`, `Accepted`, `Declined`, `Withdrawn`, `Joined`), and toggle per-offer **CTC Consent**. |
| **HR & Company Portal** | Verified domain & digital signature banner, **Issue Official Verified Offer** (auto-HMAC signed), **Offer Verification Queue** (`Verify & Sign` / `Reject`), and the **Consent-Based Candidate Cross-Check Tool** with a live **Zero-Trust Network Inspector**. |
| **Verification Certificate & Audit Modal** | Click any Offer ID (`OT-2026-XXXX`) to inspect SHA-256 hash, live **HMAC-SHA256 signature verification** (`/api/verify-signature`), **Simulate Tamper** test, chronological Digital Audit Trail, and **JSON / Printable Certificate** export. |
| **Transparency Dashboard** | Strictly **Zero-PII** TPO KPIs, interactive Company/Role filters, Average Total CTC & Fixed vs. Variable split bars, and Acceptance Rate telemetry. |
| **Blacklist & Fraud Center** | Report scam companies/HRs/candidates, searchable Public Blacklist Registry, Entity Appeal workflow, and Admin / TPO adjudication console. |

---

## Security Highlights

- **SHA-256 Document Fingerprinting:** Every uploaded or issued offer generates a canonical SHA-256 digest used for duplicate blocking and tamper evidence.
- **HMAC-SHA256 Digital Signatures:** `/api/ai-analyze` and `/api/verify-signature` sign and verify canonical offer payloads using `crypto.timingSafeEqual` against `OFFERTRUST_HMAC_SECRET`.
- **Server-Side Zero-Trust Consent Redaction:** `/api/hr-crosscheck` strips `company`, `role`, `totalCtc`, `fixedPay`, and `variablePay` on the server (`"[REDACTED_BY_CANDIDATE_CONSENT]"`) whenever `consentShared === false`, preventing sensitive compensation data from reaching the browser network tab.
- **PostgreSQL Row-Level Security (RLS):** `supabase/schema.sql` enforces strict candidate-owned, HR-consented, and TPO-admin database access policies.
- **Hardened Security Headers:** `vercel.json` sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `no-store` API caching.

---

## Tech Stack

- **Frontend:** React 18, TypeScript (Strict), Tailwind CSS, Lucide React
- **Backend (Serverless):** Vercel Functions (`api/ai-analyze.ts`, `api/verify-signature.ts`, `api/hr-crosscheck.ts`)
- **AI Engine:** `@google/genai` (`gemini-2.5-flash`) with deterministic Forensic OCR fallback
- **Persistence:** `@supabase/supabase-js` (PostgreSQL + RLS) with automatic `localStorage` fallback

---

## Local Development & 1-Click Vercel Deployment

### 1. Local Setup
```bash
npm install
cp .env.example .env.local
npm run dev
```
*(Run `vercel dev` if you want to execute `/api/*` serverless functions locally; otherwise the client seamlessly uses WebCrypto fallbacks during `vite` dev.)*

### 2. Deploy to Vercel
1. Push this repository to GitHub.
2. Import the project in **Vercel** (Framework Preset: **Vite**).
3. Configure optional Environment Variables in Vercel Project Settings:
   - `GEMINI_API_KEY` — enables `@google/genai` server-side OCR extraction
   - `OFFERTRUST_HMAC_SECRET` — secret key for HMAC-SHA256 signing & verification
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` — enables Supabase persistence using `supabase/schema.sql`
4. Click **Deploy**.
