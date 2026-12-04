import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AiUsageLog } from '../shared/types.ts';

interface AdminUserRow {
  id: number;
  email: string;
  name: string;
  role: string;
  personaType: string;
  headline: string;
  readinessScore: number;
}

interface AdminOppRow {
  id: number;
  orgName: string;
  title: string;
  category: string;
  verified: boolean;
  status: string;
}

export const AdminHubView: React.FC = () => {
  const [counts, setCounts] = useState({
    totalUsers: 0,
    totalProjects: 0,
    totalOpportunities: 0,
    totalSubmissions: 0,
  });
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [opportunities, setOpportunities] = useState<AdminOppRow[]>([]);
  const [aiLogs, setAiLogs] = useState<AiUsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAdmin();
  }, []);

  async function loadAdmin() {
    setLoading(true);
    try {
      const res = await apiFetch<{
        counts: typeof counts;
        users: AdminUserRow[];
        opportunities: AdminOppRow[];
        aiLogs: AiUsageLog[];
      }>('/api/admin/overview');
      setCounts(res.counts);
      setUsers(res.users);
      setOpportunities(res.opportunities);
      setAiLogs(res.aiLogs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin governance console.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOpportunity(opp: AdminOppRow) {
    await apiFetch(`/api/admin/opportunities/${opp.id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified: !opp.verified, status: opp.status }),
    });
    await loadAdmin();
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Platform Governance & AI Telemetry
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Oversee user roles, opportunity verification, trust standards, and live Gemini intelligence operations.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Registered Profiles</span>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {counts.totalUsers}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Portfolio Artifacts</span>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {counts.totalProjects}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Active Opportunities</span>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {counts.totalOpportunities}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Challenge Evaluations</span>
          <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {counts.totalSubmissions}
          </p>
        </div>
      </div>

      {/* Opportunity Verification Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-blue-700" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            Opportunity Verification Queue
          </h2>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 font-semibold">Opportunity</th>
                <th className="py-2.5 font-semibold">Organization</th>
                <th className="py-2.5 font-semibold">Category</th>
                <th className="py-2.5 font-semibold">Verification</th>
                <th className="py-2.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    Loading governance tables...
                  </td>
                </tr>
              ) : (
                opportunities.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 font-medium text-slate-900">{o.title}</td>
                    <td className="py-3 text-slate-600">{o.orgName}</td>
                    <td className="py-3 text-slate-600">{o.category.replace('_', ' ')}</td>
                    <td className="py-3">
                      <span className={o.verified ? 'font-medium text-emerald-700' : 'text-amber-700'}>
                        {o.verified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleVerifyOpportunity(o)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        {o.verified ? 'Revoke Verification' : 'Approve & Verify'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Users Directory */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Accounts & Workspaces
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-semibold">User</th>
                  <th className="py-2 font-semibold">Role</th>
                  <th className="py-2 font-semibold text-right">Readiness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-2">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-2.5 text-slate-600">{u.role}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{u.readinessScore}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* AI Usage Monitoring */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            AI Intelligence Usage Log
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-semibold">Feature</th>
                  <th className="py-2 font-semibold">User</th>
                  <th className="py-2 font-semibold text-right">Latency</th>
                  <th className="py-2 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {aiLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 font-medium text-slate-900">{log.feature}</td>
                    <td className="py-2.5 text-slate-600">{log.userName}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{log.latencyMs}ms</td>
                    <td
                      className={`py-2.5 text-right font-medium ${
                        log.status === 'success' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {log.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
