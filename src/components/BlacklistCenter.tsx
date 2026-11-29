import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  Flag,
  Gavel,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  BlacklistEntry,
  FraudCategory,
  FraudReport,
  TargetEntityType,
  UserRole,
} from '../types';
import { formatTimestamp } from '../utils/formatters';
import { BlacklistStatusBadge } from './StatusBadge';

interface BlacklistCenterProps {
  activeRole: UserRole;
  currentUserIdentifier: string;
  blacklist: BlacklistEntry[];
  fraudReports: FraudReport[];
  onSwitchToAdmin: () => void;
  onSubmitReport: (input: {
    targetType: TargetEntityType;
    entityNameOrEmail: string;
    offerId?: string;
    category: FraudCategory;
    evidenceNotes: string;
    reportedBy: string;
  }) => void;
  onAdminResolveReport: (reportId: string, decision: 'blacklist' | 'dismiss', adminNotes: string) => void;
  onSubmitAppeal: (blacklistId: string, appealNotes: string) => void;
  onAdminResolveAppeal: (blacklistId: string, decision: 'uphold' | 'clear', resolutionNotes: string) => void;
}

const FRAUD_CATEGORIES: FraudCategory[] = [
  'Forged Offer Letter',
  'Fake Job / Deposit Scam',
  'Inflated CTC Claim',
  'Impersonation',
];

export const BlacklistCenter: React.FC<BlacklistCenterProps> = ({
  activeRole,
  currentUserIdentifier,
  blacklist,
  fraudReports,
  onSwitchToAdmin,
  onSubmitReport,
  onAdminResolveReport,
  onSubmitAppeal,
  onAdminResolveAppeal,
}) => {
  const isAdmin = activeRole === 'admin';

  // Report Form state
  const [targetType, setTargetType] = useState<TargetEntityType>('Company');
  const [entityNameOrEmail, setEntityNameOrEmail] = useState('');
  const [offerId, setOfferId] = useState('');
  const [category, setCategory] = useState<FraudCategory>('Fake Job / Deposit Scam');
  const [evidenceNotes, setEvidenceNotes] = useState('');

  // Public Registry search & filter
  const [registrySearch, setRegistrySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Admin & Appeal modal/inline state
  const [adminNotesMap, setAdminNotesMap] = useState<Record<string, string>>({});
  const [appealingEntryId, setAppealingEntryId] = useState<string | null>(null);
  const [appealText, setAppealText] = useState('');
  const [reviewingAppealId, setReviewingAppealId] = useState<string | null>(null);
  const [appealResolutionNote, setAppealResolutionNote] = useState('');

  const filteredBlacklist = useMemo(
    () =>
      blacklist.filter((entry) => {
        if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false;
        if (registrySearch.trim()) {
          const q = registrySearch.toLowerCase();
          return (
            entry.entityName.toLowerCase().includes(q) ||
            (entry.entityIdentifier?.toLowerCase().includes(q) ?? false) ||
            entry.reason.toLowerCase().includes(q) ||
            entry.entityType.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [blacklist, registrySearch, statusFilter]
  );

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityNameOrEmail.trim() || !evidenceNotes.trim()) return;
    onSubmitReport({
      targetType,
      entityNameOrEmail,
      offerId,
      category,
      evidenceNotes,
      reportedBy: currentUserIdentifier,
    });
    setEntityNameOrEmail('');
    setOfferId('');
    setEvidenceNotes('');
  };

  const pendingReports = fraudReports.filter((r) => r.status === 'Under Review');
  const appealedEntries = blacklist.filter((b) => b.status === 'Appealed');

  return (
    <div className="space-y-6">
      {/* Admin / TPO Investigation & Appeal Queue (Highlighted in Admin View, or banner prompt otherwise) */}
      {isAdmin ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F172A] text-white">
                <Gavel className="h-5 w-5 text-amber-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Admin / TPO Fraud Investigation &amp; Appeal Console
                </h2>
                <p className="text-xs text-slate-500">
                  Review incoming fraud reports, enforce blacklists, and adjudicate entity appeals.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                {pendingReports.length} Reports Under Review
              </span>
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-indigo-800">
                {appealedEntries.length} Appeals Pending
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Incoming Fraud Reports */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <FileWarning className="h-4 w-4 text-[#EF4444]" />
                Incoming Fraud Reports ({fraudReports.length})
              </h3>
              {fraudReports.map((report) => (
                <div
                  key={report.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-700">{report.id}</span>
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {report.targetType}
                        </span>
                        <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          {report.category}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-slate-900">
                        {report.entityNameOrEmail}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        report.status === 'Under Review'
                          ? 'bg-amber-100 text-amber-800'
                          : report.status === 'Approved & Blacklisted'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {report.status}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-600">{report.evidenceNotes}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Reported by {report.reportedBy} • {formatTimestamp(report.reportedAt)}
                    {report.offerId ? ` • Offer ${report.offerId}` : ''}
                  </p>

                  {report.status === 'Under Review' ? (
                    <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                      <input
                        type="text"
                        value={adminNotesMap[report.id] || ''}
                        onChange={(e) =>
                          setAdminNotesMap((prev) => ({ ...prev, [report.id]: e.target.value }))
                        }
                        placeholder="Public TPO audit reason / decision note..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                      />
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onAdminResolveReport(
                              report.id,
                              'dismiss',
                              adminNotesMap[report.id] || 'Insufficient evidence; report dismissed.'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Dismiss Report
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAdminResolveReport(
                              report.id,
                              'blacklist',
                              adminNotesMap[report.id] ||
                                `${report.category}: ${report.evidenceNotes}`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[#EF4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Approve &amp; Blacklist Entity
                        </button>
                      </div>
                    </div>
                  ) : (
                    report.adminNotes && (
                      <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-600">
                        <span className="font-semibold">Admin Decision:</span> {report.adminNotes}
                      </p>
                    )
                  )}
                </div>
              ))}
            </div>

            {/* Active Appeals Queue */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Scale className="h-4 w-4 text-indigo-600" />
                Entity Appeals Queue ({appealedEntries.length})
              </h3>
              {appealedEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
                  No active appeals awaiting TPO review.
                </div>
              ) : (
                appealedEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs text-slate-500">{entry.id}</span>
                        <h4 className="text-sm font-bold text-slate-900">{entry.entityName}</h4>
                      </div>
                      <BlacklistStatusBadge status={entry.status} />
                    </div>
                    <p className="mt-2 text-xs text-slate-700">
                      <span className="font-semibold">Original Flag:</span> {entry.reason}
                    </p>
                    {entry.appealNotes && (
                      <div className="mt-2 rounded-lg border border-indigo-200 bg-white p-2.5 text-xs text-slate-800">
                        <span className="font-semibold text-indigo-700">Submitted Appeal Evidence:</span>{' '}
                        {entry.appealNotes}
                      </div>
                    )}

                    {reviewingAppealId === entry.id ? (
                      <div className="mt-3 space-y-2 border-t border-indigo-200 pt-3">
                        <input
                          type="text"
                          value={appealResolutionNote}
                          onChange={(e) => setAppealResolutionNote(e.target.value)}
                          placeholder="Record final TPO decision & public reason..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReviewingAppealId(null)}
                            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAdminResolveAppeal(
                                entry.id,
                                'uphold',
                                appealResolutionNote || 'Appeal evidence insufficient; blacklist upheld.'
                              );
                              setReviewingAppealId(null);
                              setAppealResolutionNote('');
                            }}
                            className="rounded-lg bg-[#EF4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
                          >
                            Uphold Blacklist
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAdminResolveAppeal(
                                entry.id,
                                'clear',
                                appealResolutionNote || 'MCA & signatory documents verified; entity cleared.'
                              );
                              setReviewingAppealId(null);
                              setAppealResolutionNote('');
                            }}
                            className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                          >
                            Approve Appeal &amp; Clear
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewingAppealId(entry.id);
                            setAppealResolutionNote('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          <Scale className="h-3.5 w-3.5" />
                          Review Appeal
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
          <div className="flex items-center gap-2.5 text-xs text-slate-700">
            <Gavel className="h-4 w-4 text-slate-500" />
            <span>
              <strong>{pendingReports.length}</strong> fraud report(s) and{' '}
              <strong>{appealedEntries.length}</strong> appeal(s) are currently awaiting TPO Admin adjudication.
            </span>
          </div>
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="rounded-lg bg-[#0F172A] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Switch to Admin / TPO View
          </button>
        </div>
      )}

      {/* Lower Two-Column Grid: Public Blacklist Registry + Report Fraud Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Public Blacklist Registry */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <ShieldAlert className="h-5 w-5 text-[#EF4444]" />
                Public Blacklist &amp; Fraud Registry
              </h2>
              <p className="text-xs text-slate-500">
                Transparent registry of verified scam employers, forged candidate claims, and active appeals.
              </p>
            </div>
          </div>

          {/* Search & Status Filter */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={registrySearch}
                onChange={(e) => setRegistrySearch(e.target.value)}
                placeholder="Search entity name, email, domain, or reason..."
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Blacklisted">Blacklisted</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Appealed">Appealed</option>
              <option value="Cleared">Cleared</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Verified Reason &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredBlacklist.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No matching entities found in the registry.
                    </td>
                  </tr>
                ) : (
                  filteredBlacklist.map((entry) => (
                    <tr key={entry.id} className="align-top hover:bg-slate-50">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900">{entry.entityName}</p>
                        {entry.entityIdentifier && (
                          <p className="font-mono text-[11px] text-slate-500">
                            {entry.entityIdentifier}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          {entry.entityType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <BlacklistStatusBadge status={entry.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-slate-500">
                        {entry.reportedDate}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        <p>{entry.reason}</p>
                        {entry.appealNotes && (
                          <p className="mt-1 text-[11px] text-indigo-700">
                            <strong>Appeal:</strong> {entry.appealNotes}
                          </p>
                        )}
                        {(entry.status === 'Blacklisted' || entry.status === 'Under Investigation') && (
                          <div className="mt-2">
                            {appealingEntryId === entry.id ? (
                              <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/50 p-2.5">
                                <input
                                  type="text"
                                  value={appealText}
                                  onChange={(e) => setAppealText(e.target.value)}
                                  placeholder="Provide MCA CIN / official verification proof..."
                                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs focus:outline-none"
                                />
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setAppealingEntryId(null)}
                                    className="rounded px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!appealText.trim()) return;
                                      onSubmitAppeal(entry.id, appealText);
                                      setAppealingEntryId(null);
                                      setAppealText('');
                                    }}
                                    className="rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                                  >
                                    Submit Appeal
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAppealingEntryId(entry.id);
                                  setAppealText('');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                              >
                                <Scale className="h-3 w-3" />
                                File Entity Appeal
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Report Fake / Misleading Offer Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#EF4444]">
              <Flag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Report Fake / Misleading Offer</h2>
              <p className="text-xs text-slate-500">Flag suspicious recruiters, domains, or forged offers</p>
            </div>
          </div>

          <form onSubmit={handleReportSubmit} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-700">Target Entity Type</label>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {(['Company', 'HR', 'Candidate'] as TargetEntityType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTargetType(t)}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      targetType === t
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Entity Name or Email</label>
              <input
                type="text"
                required
                value={entityNameOrEmail}
                onChange={(e) => setEntityNameOrEmail(e.target.value)}
                placeholder="e.g., FakeTech Pvt Ltd or hr@scam-jobs.in"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">
                Related Offer ID <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                type="text"
                value={offerId}
                onChange={(e) => setOfferId(e.target.value)}
                placeholder="e.g., OT-2026-8414"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Fraud Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FraudCategory)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
              >
                {FRAUD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Evidence Notes</label>
              <textarea
                rows={4}
                required
                value={evidenceNotes}
                onChange={(e) => setEvidenceNotes(e.target.value)}
                placeholder="Describe suspicious deposit demands, domain mismatch, or altered CTC details..."
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#EF4444] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-600"
            >
              <AlertTriangle className="h-4 w-4" />
              Submit Fraud Report to TPO
            </button>
          </form>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <span>
              All submissions are logged with timestamped evidence and reviewed by Placement Cell Admins before public blacklisting.
            </span>
          </div>
        </div>
      </div>

      {/* Quick Admin Status Summary Note */}
      {isAdmin && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
          You are viewing as <strong>Admin / TPO</strong> with full blacklist &amp; appeal adjudication privileges.
        </div>
      )}
    </div>
  );
};
