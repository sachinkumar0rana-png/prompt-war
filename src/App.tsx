import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  Database,
  KeyRound,
  LogIn,
  Menu,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { AuditModal } from './components/AuditModal';
import { BlacklistCenter } from './components/BlacklistCenter';
import { CandidatePortal } from './components/CandidatePortal';
import { HRPortal } from './components/HRPortal';
import { TransparencyDashboard } from './components/TransparencyDashboard';
import { CANDIDATE_PROFILES, HR_PROFILES } from './data/seedData';
import { useOfferTrustStore } from './hooks/useOfferTrustStore';
import { Offer, UserRole } from './types';
import { formatTimestamp, normalizeString } from './utils/formatters';

export function App() {
  const store = useOfferTrustStore();

  const [inspectedOfferId, setInspectedOfferId] = useState<string | null>(null);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(store.geminiApiKey);

  // Sub-tabs for Public and Admin workspaces
  const [publicSubTab, setPublicSubTab] = useState<'transparency' | 'blacklist'>('transparency');
  const [adminSubTab, setAdminSubTab] = useState<'blacklist' | 'transparency'>('blacklist');

  // Global Esc handler for top-level modals/drawers
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setIsNotifOpen(false);
      setIsAuthModalOpen(false);
      setIsSettingsOpen(false);
      setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const inspectedOffer: Offer | null = useMemo(
    () => store.offers.find((o) => o.id === inspectedOfferId) || null,
    [store.offers, inspectedOfferId]
  );

  const unreadCount = useMemo(
    () => store.notifications.filter((n) => !n.read).length,
    [store.notifications]
  );

  const candidateOffers = useMemo(
    () =>
      store.offers.filter(
        (o) => normalizeString(o.candidateEmail) === normalizeString(store.currentCandidate.email)
      ),
    [store.offers, store.currentCandidate.email]
  );

  const currentUserIdentifier = useMemo(() => {
    if (store.activeRole === 'candidate') return store.currentCandidate.email;
    if (store.activeRole === 'hr') return store.currentHR.email;
    if (store.activeRole === 'admin') return 'tpo.admin@college.edu';
    return 'public.observer@college.edu';
  }, [store.activeRole, store.currentCandidate.email, store.currentHR.email]);

  const roleTabs: { id: UserRole; label: string; icon: React.ReactNode }[] = [
    { id: 'candidate', label: 'Candidate View', icon: <User className="h-4 w-4" /> },
    { id: 'hr', label: 'HR / Company View', icon: <Briefcase className="h-4 w-4" /> },
    { id: 'admin', label: 'Admin / TPO View', icon: <UserCheck className="h-4 w-4" /> },
    { id: 'public', label: 'Transparency & Blacklist', icon: <BarChart3 className="h-4 w-4" /> },
  ];

  const handleOpenOfferById = (offerId?: string) => {
    if (!offerId) return;
    const found = store.offers.find((o) => o.id === offerId);
    if (found) setInspectedOfferId(found.id);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900">
      {/* Persistent Deep Navy Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0F172A]/95 text-white shadow-md backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 ring-1 ring-emerald-400/40">
              <ShieldCheck className="h-6 w-6 text-[#10B981]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-white">OfferTrust</span>
                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                  PromptWars 2026
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Zero-Trust Verified Recruitment Offer Portal
              </p>
            </div>
          </div>

          {/* Desktop 1-Click Role Switcher */}
          <nav
            aria-label="1-Click Role Switcher"
            className="hidden items-center gap-1 rounded-xl bg-slate-900/90 p-1 ring-1 ring-slate-700/70 lg:flex"
          >
            {roleTabs.map((tab) => {
              const active = store.activeRole === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => store.setActiveRole(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#10B981] text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            {/* AI Settings Trigger */}
            <button
              type="button"
              onClick={() => {
                setApiKeyDraft(store.geminiApiKey);
                setIsSettingsOpen(true);
              }}
              title="AI Verification Engine Settings"
              className="hidden rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white sm:inline-flex"
            >
              <Settings className="h-4 w-4" />
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:w-96">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <span className="text-xs font-bold text-slate-900">
                      Live Verification &amp; Status Updates ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={store.markAllNotificationsRead}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {store.notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">
                        No notifications yet.
                      </p>
                    ) : (
                      store.notifications.map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => {
                            store.markNotificationRead(notif.id);
                            if (notif.relatedOfferId) {
                              handleOpenOfferById(notif.relatedOfferId);
                              setIsNotifOpen(false);
                            }
                          }}
                          className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                            !notif.read ? 'bg-emerald-50/40' : 'bg-white'
                          }`}
                        >
                          <span
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                              notif.severity === 'success'
                                ? 'bg-[#10B981]'
                                : notif.severity === 'warning'
                                  ? 'bg-[#F59E0B]'
                                  : notif.severity === 'danger'
                                    ? 'bg-[#EF4444]'
                                    : 'bg-sky-500'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-900">{notif.title}</p>
                            <p className="mt-0.5 text-xs text-slate-600">{notif.message}</p>
                            <p className="mt-1 text-[10px] text-slate-400">
                              {formatTimestamp(notif.timestamp)}
                              {notif.relatedOfferId
                                ? ` • Click to inspect ${notif.relatedOfferId}`
                                : ''}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Simulated Role-Based Auth Modal Button */}
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 sm:inline-flex"
            >
              <LogIn className="h-3.5 w-3.5 text-emerald-400" />
              Role Auth
            </button>

            {/* Reset Demo Data Button */}
            <button
              type="button"
              onClick={store.resetDemoData}
              title="Reset Demo Data to Initial PromptWars 2026 State"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-amber-500/50 hover:text-amber-300 md:inline-flex"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Reset Demo</span>
            </button>

            {/* Mobile / Tablet Drawer Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Responsive Navigation Drawer */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Drawer"
        >
          <div
            className="flex h-full w-72 flex-col justify-between bg-[#0F172A] p-5 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#10B981]" />
                  <span className="text-base font-bold">OfferTrust</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close mobile menu"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  1-Click Role Switcher
                </p>
                {roleTabs.map((tab) => {
                  const active = store.activeRole === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        store.setActiveRole(tab.id);
                        setIsMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        active
                          ? 'bg-[#10B981] text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {tab.icon}
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsAuthModalOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-xs font-semibold text-white"
                >
                  <LogIn className="h-4 w-4 text-emerald-400" />
                  Switch Role / Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setApiKeyDraft(store.geminiApiKey);
                    setIsSettingsOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-xs font-semibold text-white"
                >
                  <Settings className="h-4 w-4 text-slate-300" />
                  AI Engine Settings
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                store.resetDemoData();
                setIsMobileMenuOpen(false);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs font-semibold text-amber-300"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Demo Data
            </button>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {store.activeRole === 'candidate' && (
          <CandidatePortal
            candidate={store.currentCandidate}
            offers={candidateOffers}
            allOffers={store.offers}
            blacklist={store.blacklist}
            geminiApiKey={store.geminiApiKey}
            onInspectOffer={(offer) => setInspectedOfferId(offer.id)}
            onUpdateStatus={store.updateOfferStatus}
            onToggleConsent={store.toggleOfferConsent}
            onSubmitUploadedOffer={store.uploadCandidateOffer}
          />
        )}

        {store.activeRole === 'hr' && (
          <HRPortal
            hrProfile={store.currentHR}
            offers={store.offers}
            onInspectOffer={(offer) => setInspectedOfferId(offer.id)}
            onIssueOffer={store.issueOfficialOffer}
            onVerifyOffer={store.verifyPendingOffer}
            onRejectOffer={store.rejectPendingOffer}
          />
        )}

        {store.activeRole === 'admin' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  Admin / Training &amp; Placement Office (TPO) Portal
                </h1>
                <p className="text-xs text-slate-500">
                  Manage campus-wide fraud enforcement, entity appeals, and Zero-PII placement analytics.
                </p>
              </div>
              <div className="flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setAdminSubTab('blacklist')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    adminSubTab === 'blacklist'
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fraud &amp; Appeal Console
                </button>
                <button
                  type="button"
                  onClick={() => setAdminSubTab('transparency')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    adminSubTab === 'transparency'
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  TPO KPIs &amp; Benchmarks
                </button>
              </div>
            </div>

            {adminSubTab === 'blacklist' ? (
              <BlacklistCenter
                activeRole={store.activeRole}
                currentUserIdentifier={currentUserIdentifier}
                blacklist={store.blacklist}
                fraudReports={store.fraudReports}
                onSwitchToAdmin={() => store.setActiveRole('admin')}
                onSubmitReport={store.submitFraudReport}
                onAdminResolveReport={store.adminResolveFraudReport}
                onSubmitAppeal={store.submitBlacklistAppeal}
                onAdminResolveAppeal={store.adminResolveAppeal}
              />
            ) : (
              <TransparencyDashboard
                offers={store.offers}
                blacklist={store.blacklist}
                fraudReports={store.fraudReports}
              />
            )}
          </div>
        )}

        {store.activeRole === 'public' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  Public Transparency &amp; Blacklist Portal
                </h1>
                <p className="text-xs text-slate-500">
                  Open Zero-PII compensation benchmarks and verified campus recruitment blacklist registry.
                </p>
              </div>
              <div className="flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPublicSubTab('transparency')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    publicSubTab === 'transparency'
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Compensation Benchmarks
                </button>
                <button
                  type="button"
                  onClick={() => setPublicSubTab('blacklist')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    publicSubTab === 'blacklist'
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Blacklist &amp; Report Fraud
                </button>
              </div>
            </div>

            {publicSubTab === 'transparency' ? (
              <TransparencyDashboard
                offers={store.offers}
                blacklist={store.blacklist}
                fraudReports={store.fraudReports}
              />
            ) : (
              <BlacklistCenter
                activeRole={store.activeRole}
                currentUserIdentifier={currentUserIdentifier}
                blacklist={store.blacklist}
                fraudReports={store.fraudReports}
                onSwitchToAdmin={() => store.setActiveRole('admin')}
                onSubmitReport={store.submitFraudReport}
                onAdminResolveReport={store.adminResolveFraudReport}
                onSubmitAppeal={store.submitBlacklistAppeal}
                onAdminResolveAppeal={store.adminResolveAppeal}
              />
            )}
          </div>
        )}
      </main>

      {/* Footer with Persistence Status & Reset Demo Data */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
              <strong>OfferTrust</strong> • PromptWars 2026 Zero-Trust Architecture
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <Database className="h-3 w-3 text-indigo-600" />
              {store.persistenceMode}
            </span>
          </div>
          <button
            type="button"
            onClick={store.resetDemoData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        </div>
      </footer>

      {/* Offer Verification Certificate & Audit Modal */}
      <AuditModal
        offer={inspectedOffer}
        auditLogs={store.auditLogs}
        onClose={() => setInspectedOfferId(null)}
      />

      {/* Simulated Role-Based Authentication Modal */}
      {isAuthModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={() => setIsAuthModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Simulated Role-Based Authentication"
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0F172A] px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold">Simulated Role-Based Authentication</h3>
                  <p className="text-xs text-slate-300">
                    Switch verified session personas for instant workflow evaluation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(false)}
                aria-label="Close auth modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Sign in as Verified Candidate
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CANDIDATE_PROFILES.map((cand) => {
                    const selected =
                      store.activeRole === 'candidate' &&
                      store.currentCandidate.email === cand.email;
                    return (
                      <button
                        key={cand.email}
                        type="button"
                        onClick={() => {
                          store.setCurrentCandidate(cand);
                          store.setActiveRole('candidate');
                          setIsAuthModalOpen(false);
                          store.addToast({
                            type: 'success',
                            title: `Signed in as ${cand.name}`,
                            description: `${cand.degree} (${cand.email})`,
                          });
                        }}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-sm font-bold text-slate-900">{cand.name}</p>
                        <p className="text-xs text-slate-500">{cand.email}</p>
                        <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                          {cand.degree} • CGPA {cand.cgpa}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Sign in as Verified Corporate HR
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {HR_PROFILES.map((hr) => {
                    const selected =
                      store.activeRole === 'hr' && store.currentHR.email === hr.email;
                    return (
                      <button
                        key={hr.email}
                        type="button"
                        onClick={() => {
                          store.setCurrentHR(hr);
                          store.setActiveRole('hr');
                          setIsAuthModalOpen(false);
                          store.addToast({
                            type: 'success',
                            title: `Signed in as ${hr.name} (${hr.company})`,
                            description: `Verified domain @${hr.domain}`,
                          });
                        }}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-sm font-bold text-slate-900">{hr.name}</p>
                        <p className="text-xs text-slate-500">
                          {hr.company} • {hr.title}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-emerald-700">
                          @{hr.domain}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Institution &amp; Public Access
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      store.setActiveRole('admin');
                      setIsAuthModalOpen(false);
                      store.addToast({
                        type: 'info',
                        title: 'Signed in as TPO Admin',
                        description: 'Full Fraud & Blacklist adjudication enabled.',
                      });
                    }}
                    className="rounded-xl border border-slate-200 p-3 text-left transition hover:bg-slate-50"
                  >
                    <p className="text-sm font-bold text-slate-900">TPO Admin</p>
                    <p className="text-xs text-slate-500">tpo.admin@college.edu</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      store.setActiveRole('public');
                      setIsAuthModalOpen(false);
                    }}
                    className="rounded-xl border border-slate-200 p-3 text-left transition hover:bg-slate-50"
                  >
                    <p className="text-sm font-bold text-slate-900">Public Transparency</p>
                    <p className="text-xs text-slate-500">Zero-PII Benchmarks</p>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optional Gemini AI Engine Settings Modal */}
      {isSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={() => setIsSettingsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="AI Extraction Engine Configuration"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0F172A] px-5 py-4 text-white">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold">AI Extraction Engine Configuration</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                aria-label="Close settings modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-xs text-slate-600">
                OfferTrust executes forensic OCR via{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  /api/ai-analyze
                </code>{' '}
                using <strong>@google/genai</strong> when configured, with an automatic deterministic fallback so it works 100% offline.
              </p>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Gemini API Key <span className="font-normal text-slate-400">(Optional Client Header)</span>
                </label>
                <input
                  type="password"
                  value={apiKeyDraft}
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  placeholder="AIza..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    store.saveGeminiApiKey(apiKeyDraft.trim());
                    setIsSettingsOpen(false);
                    store.addToast({
                      type: 'success',
                      title: apiKeyDraft.trim()
                        ? 'Gemini API Key Saved'
                        : 'Using Deterministic Forensic OCR Fallback',
                      description: 'AI pipeline configuration updated.',
                    });
                  }}
                  className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Save Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification Stack */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
        {store.toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md"
          >
            {toast.type === 'success' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            )}
            {toast.type === 'warning' && (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
            )}
            {toast.type === 'error' && (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            )}
            {toast.type === 'info' && (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            )}

            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] text-slate-600">{toast.description}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => store.dismissToast(toast.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
