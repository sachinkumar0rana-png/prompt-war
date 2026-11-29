import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Filter,
  IndianRupee,
  Lock,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { BlacklistEntry, FraudReport, Offer } from '../types';
import { formatINR, formatINRLakhs } from '../utils/formatters';

interface TransparencyDashboardProps {
  offers: Offer[];
  blacklist: BlacklistEntry[];
  fraudReports: FraudReport[];
}

interface CompanyBenchmark {
  company: string;
  offerCount: number;
  avgTotalCtc: number;
  avgFixedPay: number;
  avgVariablePay: number;
  acceptanceRate: number;
  roles: string[];
}

export const TransparencyDashboard: React.FC<TransparencyDashboardProps> = ({
  offers,
  blacklist,
  fraudReports,
}) => {
  const [companyFilter, setCompanyFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  const verifiedOffers = useMemo(
    () => offers.filter((o) => o.verificationStatus === 'Verified'),
    [offers]
  );

  const uniqueCompanies = useMemo(
    () => Array.from(new Set(verifiedOffers.map((o) => o.company))).sort(),
    [verifiedOffers]
  );

  const uniqueRoles = useMemo(
    () => Array.from(new Set(verifiedOffers.map((o) => o.role))).sort(),
    [verifiedOffers]
  );

  const filteredOffers = useMemo(
    () =>
      verifiedOffers.filter((o) => {
        if (companyFilter !== 'ALL' && o.company !== companyFilter) return false;
        if (roleFilter !== 'ALL' && o.role !== roleFilter) return false;
        return true;
      }),
    [verifiedOffers, companyFilter, roleFilter]
  );

  const benchmarks: CompanyBenchmark[] = useMemo(() => {
    const grouped = new Map<string, Offer[]>();
    filteredOffers.forEach((o) => {
      const list = grouped.get(o.company) || [];
      list.push(o);
      grouped.set(o.company, list);
    });

    return Array.from(grouped.entries())
      .map(([company, list]) => {
        const count = list.length;
        const avgTotalCtc = Math.round(list.reduce((s, o) => s + o.totalCtc, 0) / count);
        const avgFixedPay = Math.round(list.reduce((s, o) => s + o.fixedPay, 0) / count);
        const avgVariablePay = Math.round(list.reduce((s, o) => s + o.variablePay, 0) / count);
        const acceptedCount = list.filter(
          (o) => o.offerStatus === 'Accepted' || o.offerStatus === 'Joined'
        ).length;
        const acceptanceRate = Math.round((acceptedCount / count) * 100);
        return {
          company,
          offerCount: count,
          avgTotalCtc,
          avgFixedPay,
          avgVariablePay,
          acceptanceRate,
          roles: Array.from(new Set(list.map((o) => o.role))),
        };
      })
      .sort((a, b) => b.avgTotalCtc - a.avgTotalCtc);
  }, [filteredOffers]);

  const maxCtc = useMemo(
    () => Math.max(1000000, ...benchmarks.map((b) => b.avgTotalCtc)),
    [benchmarks]
  );

  // TPO KPI metrics
  const totalVerifiedCount = verifiedOffers.length;
  const totalVerifiedValue = verifiedOffers.reduce((sum, o) => sum + o.totalCtc, 0);
  const fakeOffersBlocked =
    offers.filter((o) => o.verificationStatus === 'Rejected').length +
    fraudReports.filter((r) => r.status === 'Approved & Blacklisted').length;
  const activeBlacklistedCount = blacklist.filter((b) => b.status === 'Blacklisted').length;

  return (
    <div className="space-y-6">
      {/* Zero-PII Policy Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-emerald-950">
              Zero-PII Verified Compensation Telemetry
            </p>
            <p className="text-xs text-emerald-800">
              All candidate names, emails, roll numbers, and personal identifiers are strictly anonymized on this public dashboard.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
          Cryptographically Aggregated
        </span>
      </div>

      {/* Placement Coordinator / TPO KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Verified Offers
            </span>
            <ShieldCheck className="h-5 w-5 text-[#10B981]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{totalVerifiedCount}</p>
          <p className="mt-1 text-xs text-slate-500">Across {uniqueCompanies.length} verified employers</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Verified Value
            </span>
            <IndianRupee className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {formatINRLakhs(totalVerifiedValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {formatINR(totalVerifiedValue)} aggregate CTC
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Fake Offers Blocked
            </span>
            <ShieldAlert className="h-5 w-5 text-[#EF4444]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#EF4444]">{fakeOffersBlocked}</p>
          <p className="mt-1 text-xs text-slate-500">AI Fraud Shield &amp; TPO rejections</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Active Blacklisted Entities
            </span>
            <Building2 className="h-5 w-5 text-[#F59E0B]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{activeBlacklistedCount}</p>
          <p className="mt-1 text-xs text-slate-500">
            +{blacklist.filter((b) => b.status === 'Appealed' || b.status === 'Under Investigation').length} under review/appeal
          </p>
        </div>
      </div>

      {/* Interactive Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Filter className="h-4 w-4 text-slate-500" />
          Verified Compensation Benchmarks
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-500">Company:</label>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="ALL">All Verified Companies</option>
              {uniqueCompanies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-500">Role:</label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="ALL">All Roles</option>
              {uniqueRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {(companyFilter !== 'ALL' || roleFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setCompanyFilter('ALL');
                setRoleFilter('ALL');
              }}
              className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Charts Grid */}
      {benchmarks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No verified offers match the selected Company &amp; Role filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Chart 1: Average Total CTC & Fixed vs Variable Split */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <BarChart3 className="h-4 w-4 text-emerald-600" />
                  Average Total CTC &amp; Fixed vs. Variable Split
                </h3>
                <p className="text-xs text-slate-500">
                  Verified compensation breakdown across campus recruiters
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0F172A]" /> Fixed
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" /> Variable
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {benchmarks.map((b) => {
                const fixedWidthPct = Math.round((b.avgFixedPay / maxCtc) * 100);
                const varWidthPct = Math.round((b.avgVariablePay / maxCtc) * 100);
                return (
                  <div key={b.company} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900">{b.company}</span>
                        <span className="ml-2 text-[11px] text-slate-500">
                          ({b.offerCount} verified • {b.roles.join(', ')})
                        </span>
                      </div>
                      <span className="font-bold text-slate-900">{formatINR(b.avgTotalCtc)}</span>
                    </div>

                    <div className="flex h-6 w-full overflow-hidden rounded-lg bg-slate-100">
                      <div
                        style={{ width: `${Math.max(4, fixedWidthPct)}%` }}
                        className="flex items-center justify-end bg-[#0F172A] px-2 text-[10px] font-semibold text-white transition-all duration-500"
                        title={`Fixed: ${formatINR(b.avgFixedPay)}`}
                      >
                        {fixedWidthPct > 18 && formatINRLakhs(b.avgFixedPay)}
                      </div>
                      <div
                        style={{ width: `${Math.max(2, varWidthPct)}%` }}
                        className="flex items-center justify-center bg-[#10B981] px-1 text-[10px] font-semibold text-white transition-all duration-500"
                        title={`Variable: ${formatINR(b.avgVariablePay)}`}
                      >
                        {varWidthPct > 10 && formatINRLakhs(b.avgVariablePay)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chart 2: Offer Acceptance Rates */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <TrendingUp className="h-4 w-4 text-indigo-600" />
                  Offer Acceptance Rates
                </h3>
                <p className="text-xs text-slate-500">
                  Percentage of verified offers Accepted or Joined per company
                </p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                Real-Time Telemetry
              </span>
            </div>

            <div className="space-y-4">
              {benchmarks.map((b) => (
                <div key={b.company} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">{b.company}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        b.acceptanceRate >= 50 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {b.acceptanceRate}% Accepted
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${Math.max(4, b.acceptanceRate)}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${
                        b.acceptanceRate >= 75
                          ? 'bg-[#10B981]'
                          : b.acceptanceRate > 0
                            ? 'bg-indigo-500'
                            : 'bg-slate-300'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Anonymized Table Summary */}
            <div className="mt-6 overflow-hidden rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Company</th>
                    <th className="px-3 py-2">Avg Fixed</th>
                    <th className="px-3 py-2">Avg Variable</th>
                    <th className="px-3 py-2">Fixed %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {benchmarks.map((b) => (
                    <tr key={b.company}>
                      <td className="px-3 py-2 font-semibold text-slate-900">{b.company}</td>
                      <td className="px-3 py-2 text-slate-700">{formatINR(b.avgFixedPay)}</td>
                      <td className="px-3 py-2 text-slate-600">{formatINR(b.avgVariablePay)}</td>
                      <td className="px-3 py-2 font-semibold text-emerald-700">
                        {Math.round((b.avgFixedPay / Math.max(1, b.avgTotalCtc)) * 100)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
