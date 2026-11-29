import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  SEED_AUDIT_LOGS,
  SEED_BLACKLIST,
  SEED_FRAUD_REPORTS,
  SEED_NOTIFICATIONS,
  SEED_OFFERS,
} from '../data/seedData';
import type {
  AppNotification,
  AuditEvent,
  BlacklistEntry,
  FraudReport,
  Offer,
} from '../types';

export interface OfferTrustPersistedState {
  offers: Offer[];
  auditLogs: AuditEvent[];
  fraudReports: FraudReport[];
  blacklist: BlacklistEntry[];
  notifications: AppNotification[];
}

const STORAGE_KEYS = {
  offers: 'offertrust_v1_offers',
  auditLogs: 'offertrust_v1_auditLogs',
  fraudReports: 'offertrust_v1_fraudReports',
  blacklist: 'offertrust_v1_blacklist',
  notifications: 'offertrust_v1_notifications',
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

let supabaseClient: SupabaseClient | null = null;
if (supabaseUrl && supabaseAnonKey) {
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseClient);
}

export function getPersistenceModeLabel(): string {
  return supabaseClient
    ? 'Supabase PostgreSQL (RLS) + Serverless API'
    : 'LocalStorage + Serverless API Fallback';
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadInitialLocalState(): OfferTrustPersistedState {
  return {
    offers: readLocal<Offer[]>(STORAGE_KEYS.offers, SEED_OFFERS),
    auditLogs: readLocal<AuditEvent[]>(STORAGE_KEYS.auditLogs, SEED_AUDIT_LOGS),
    fraudReports: readLocal<FraudReport[]>(STORAGE_KEYS.fraudReports, SEED_FRAUD_REPORTS),
    blacklist: readLocal<BlacklistEntry[]>(STORAGE_KEYS.blacklist, SEED_BLACKLIST),
    notifications: readLocal<AppNotification[]>(STORAGE_KEYS.notifications, SEED_NOTIFICATIONS),
  };
}

export function saveLocalState(state: OfferTrustPersistedState): void {
  localStorage.setItem(STORAGE_KEYS.offers, JSON.stringify(state.offers));
  localStorage.setItem(STORAGE_KEYS.auditLogs, JSON.stringify(state.auditLogs));
  localStorage.setItem(STORAGE_KEYS.fraudReports, JSON.stringify(state.fraudReports));
  localStorage.setItem(STORAGE_KEYS.blacklist, JSON.stringify(state.blacklist));
  localStorage.setItem(STORAGE_KEYS.notifications, JSON.stringify(state.notifications));
}

export async function hydrateFromSupabaseIfAvailable(): Promise<OfferTrustPersistedState | null> {
  if (!supabaseClient) return null;

  try {
    const [offersRes, auditRes, reportsRes, blacklistRes, notifRes] = await Promise.all([
      supabaseClient.from('offers').select('*').order('issued_date', { ascending: false }),
      supabaseClient.from('audit_logs').select('*').order('timestamp', { ascending: true }),
      supabaseClient.from('fraud_reports').select('*').order('reported_at', { ascending: false }),
      supabaseClient.from('blacklist_entries').select('*').order('reported_date', { ascending: false }),
      supabaseClient.from('notifications').select('*').order('timestamp', { ascending: false }),
    ]);

    if (offersRes.error || !offersRes.data || offersRes.data.length === 0) {
      return null;
    }

    const mappedOffers: Offer[] = offersRes.data.map((row) => ({
      id: row.id,
      candidateName: row.candidate_name,
      candidateEmail: row.candidate_email,
      company: row.company,
      companyDomain: row.company_domain ?? undefined,
      role: row.role,
      totalCtc: Number(row.total_ctc),
      fixedPay: Number(row.fixed_pay),
      variablePay: Number(row.variable_pay),
      offerStatus: row.offer_status,
      verificationStatus: row.verification_status,
      aiTrustScore: row.ai_trust_score,
      aiFlags: Array.isArray(row.ai_flags) ? row.ai_flags : [],
      consentShared: Boolean(row.consent_shared),
      hash: row.hash,
      hmacSignature: row.hmac_signature,
      issuedBy: row.issued_by,
      verifiedBy: row.verified_by ?? undefined,
      rejectionReason: row.rejection_reason ?? undefined,
      issuedDate: row.issued_date,
      expiryDate: row.expiry_date,
      source: row.source,
      rawDocumentSnippet: row.raw_document_snippet ?? undefined,
    }));

    const mappedAudits: AuditEvent[] = (auditRes.data || []).map((row) => ({
      id: row.id,
      offerId: row.offer_id,
      timestamp: row.timestamp,
      actor: row.actor,
      actorRole: row.actor_role,
      action: row.action,
      details: row.details,
      type: row.type,
    }));

    const mappedReports: FraudReport[] = (reportsRes.data || []).map((row) => ({
      id: row.id,
      targetType: row.target_type,
      entityNameOrEmail: row.entity_name_or_email,
      offerId: row.offer_id ?? undefined,
      category: row.category,
      evidenceNotes: row.evidence_notes,
      reportedBy: row.reported_by,
      reportedAt: row.reported_at,
      status: row.status,
      adminNotes: row.admin_notes ?? undefined,
    }));

    const mappedBlacklist: BlacklistEntry[] = (blacklistRes.data || []).map((row) => ({
      id: row.id,
      entityName: row.entity_name,
      entityIdentifier: row.entity_identifier ?? undefined,
      entityType: row.entity_type,
      status: row.status,
      reason: row.reason,
      reportedDate: row.reported_date,
      appealNotes: row.appeal_notes ?? undefined,
      appealSubmittedAt: row.appeal_submitted_at ?? undefined,
      resolutionNotes: row.resolution_notes ?? undefined,
    }));

    const mappedNotifications: AppNotification[] = (notifRes.data || []).map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      timestamp: row.timestamp,
      read: Boolean(row.read),
      targetRole: row.target_role,
      severity: row.severity,
      relatedOfferId: row.related_offer_id ?? undefined,
    }));

    return {
      offers: mappedOffers,
      auditLogs: mappedAudits,
      fraudReports: mappedReports,
      blacklist: mappedBlacklist,
      notifications: mappedNotifications,
    };
  } catch {
    return null;
  }
}

export async function syncOfferToSupabase(offer: Offer): Promise<void> {
  if (!supabaseClient) return;
  try {
    await supabaseClient.from('offers').upsert({
      id: offer.id,
      candidate_name: offer.candidateName,
      candidate_email: offer.candidateEmail,
      company: offer.company,
      company_domain: offer.companyDomain ?? null,
      role: offer.role,
      total_ctc: offer.totalCtc,
      fixed_pay: offer.fixedPay,
      variable_pay: offer.variablePay,
      offer_status: offer.offerStatus,
      verification_status: offer.verificationStatus,
      ai_trust_score: offer.aiTrustScore,
      ai_flags: offer.aiFlags,
      consent_shared: offer.consentShared,
      hash: offer.hash,
      hmac_signature: offer.hmacSignature,
      issued_by: offer.issuedBy,
      verified_by: offer.verifiedBy ?? null,
      rejection_reason: offer.rejectionReason ?? null,
      issued_date: offer.issuedDate,
      expiry_date: offer.expiryDate,
      source: offer.source,
      raw_document_snippet: offer.rawDocumentSnippet ?? null,
    });
  } catch {
    // Non-blocking cloud sync
  }
}

export async function syncAuditToSupabase(event: AuditEvent): Promise<void> {
  if (!supabaseClient) return;
  try {
    await supabaseClient.from('audit_logs').upsert({
      id: event.id,
      offer_id: event.offerId,
      timestamp: event.timestamp,
      actor: event.actor,
      actor_role: event.actorRole,
      action: event.action,
      details: event.details,
      type: event.type,
    });
  } catch {
    // Non-blocking cloud sync
  }
}
