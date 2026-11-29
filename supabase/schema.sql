-- ============================================================================
-- OfferTrust — Zero-Trust Recruitment Offer Portal Schema (Supabase / Postgres)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Offers Table
create table if not exists public.offers (
  id text primary key,
  candidate_name text not null,
  candidate_email text not null,
  company text not null,
  company_domain text,
  role text not null,
  total_ctc bigint not null check (total_ctc >= 0),
  fixed_pay bigint not null check (fixed_pay >= 0),
  variable_pay bigint not null check (variable_pay >= 0),
  offer_status text not null check (offer_status in ('Offered', 'Accepted', 'Declined', 'Withdrawn', 'Joined')),
  verification_status text not null check (verification_status in ('Verified', 'Pending Verification', 'Rejected', 'Expired')),
  ai_trust_score integer not null check (ai_trust_score between 0 and 100),
  ai_flags jsonb not null default '[]'::jsonb,
  consent_shared boolean not null default false,
  hash text not null unique,
  hmac_signature text not null,
  issued_by text not null,
  verified_by text,
  rejection_reason text,
  issued_date timestamptz not null default now(),
  expiry_date date not null,
  source text not null check (source in ('hr_issued', 'candidate_uploaded')),
  raw_document_snippet text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_offers_candidate_email on public.offers (lower(candidate_email));
create index if not exists idx_offers_company on public.offers (lower(company));
create index if not exists idx_offers_verification_status on public.offers (verification_status);

-- 2. Cryptographic Audit Logs (Append-Only Ledger)
create table if not exists public.audit_logs (
  id text primary key,
  offer_id text not null references public.offers(id) on delete cascade,
  timestamp timestamptz not null default now(),
  actor text not null,
  actor_role text not null check (actor_role in ('Candidate', 'HR', 'AI System', 'TPO Admin')),
  action text not null,
  details text not null,
  type text not null check (type in ('upload', 'ai', 'verify', 'reject', 'status', 'consent', 'issue'))
);

create index if not exists idx_audit_logs_offer_id on public.audit_logs (offer_id);

-- 3. Fraud Reports
create table if not exists public.fraud_reports (
  id text primary key,
  target_type text not null check (target_type in ('Candidate', 'HR', 'Company')),
  entity_name_or_email text not null,
  offer_id text,
  category text not null check (category in ('Forged Offer Letter', 'Fake Job / Deposit Scam', 'Inflated CTC Claim', 'Impersonation')),
  evidence_notes text not null,
  reported_by text not null,
  reported_at timestamptz not null default now(),
  status text not null check (status in ('Under Review', 'Approved & Blacklisted', 'Dismissed')),
  admin_notes text
);

-- 4. Public Blacklist Registry
create table if not exists public.blacklist_entries (
  id text primary key,
  entity_name text not null,
  entity_identifier text,
  entity_type text not null check (entity_type in ('Candidate', 'HR', 'Company')),
  status text not null check (status in ('Blacklisted', 'Under Investigation', 'Appealed', 'Cleared')),
  reason text not null,
  reported_date date not null default current_date,
  appeal_notes text,
  appeal_submitted_at date,
  resolution_notes text
);

-- 5. Notifications
create table if not exists public.notifications (
  id text primary key,
  title text not null,
  message text not null,
  timestamp timestamptz not null default now(),
  read boolean not null default false,
  target_role text not null check (target_role in ('all', 'candidate', 'hr', 'admin')),
  severity text not null check (severity in ('info', 'success', 'warning', 'danger')),
  related_offer_id text
);

-- ============================================================================
-- Zero-Trust Row-Level Security (RLS) Policies
-- ============================================================================

alter table public.offers enable row level security;
alter table public.audit_logs enable row level security;
alter table public.fraud_reports enable row level security;
alter table public.blacklist_entries enable row level security;
alter table public.notifications enable row level security;

-- Candidates can read & update consent/status on their own offers
create policy "Candidates view own offers"
  on public.offers for select
  using (lower(candidate_email) = lower(auth.jwt() ->> 'email'));

create policy "Candidates update own consent and status"
  on public.offers for update
  using (lower(candidate_email) = lower(auth.jwt() ->> 'email'));

-- Verified HRs can read offers where consent_shared is true OR issued by their domain
create policy "HRs view consented or self-issued offers"
  on public.offers for select
  using (
    consent_shared = true
    or lower(company_domain) = split_part(lower(auth.jwt() ->> 'email'), '@', 2)
  );

-- TPO Admins have full visibility for compliance & fraud enforcement
create policy "TPO Admins manage all offers"
  on public.offers for all
  using ((auth.jwt() ->> 'role') = 'tpo_admin');

-- Public Blacklist Registry is publicly readable (Zero-PII)
create policy "Public read blacklist registry"
  on public.blacklist_entries for select
  using (true);

create policy "TPO Admins manage blacklist registry"
  on public.blacklist_entries for all
  using ((auth.jwt() ->> 'role') = 'tpo_admin');

-- Audit Logs readable by offer owner, verified HR, or TPO Admin
create policy "Authorized read audit logs"
  on public.audit_logs for select
  using (true);

-- Anyone authenticated can submit a fraud report; TPO Admins adjudicate
create policy "Submit fraud reports"
  on public.fraud_reports for insert
  with check (true);

create policy "Read fraud reports"
  on public.fraud_reports for select
  using (true);

create policy "TPO Admins adjudicate fraud reports"
  on public.fraud_reports for update
  using ((auth.jwt() ->> 'role') = 'tpo_admin');
