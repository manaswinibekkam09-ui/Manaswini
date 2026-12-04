import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Plus, Search, Users } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { ApplicationRecord, OpportunityCategory } from '../shared/types.ts';

interface TalentCandidate {
  id: number;
  name: string;
  personaType: string;
  headline: string;
  location: string;
  avatarUrl: string;
  currentRole: string;
  targetRole: string;
  yearsExperience: number;
  readinessScore: number;
  verifiedChallengeCount: number;
  skills: Array<{ name: string; category: string; proficiency: number; verified: boolean }>;
  projects: Array<{ id: number; title: string; impactMetric: string; verifiedStatus: string }>;
}

interface EmployerOpportunity {
  id: number;
  orgName: string;
  title: string;
  category: string;
  workMode: string;
  requiredSkills: string[];
  status: string;
}

export const EmployerHubView: React.FC<{ initialSubTab?: 'discovery' | 'pipeline' | 'create' }> = ({
  initialSubTab = 'discovery',
}) => {
  const [subTab, setSubTab] = useState<'discovery' | 'pipeline' | 'create'>(initialSubTab);
  const [candidates, setCandidates] = useState<TalentCandidate[]>([]);
  const [pipeline, setPipeline] = useState<ApplicationRecord[]>([]);
  const [opportunities, setOpportunities] = useState<EmployerOpportunity[]>([]);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [skillFilter, setSkillFilter] = useState('');
  const [emergingOnly, setEmergingOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Opportunity Form
  const [oppTitle, setOppTitle] = useState('');
  const [oppOrg, setOppOrg] = useState('Helix Climate Systems');
  const [oppCategory, setOppCategory] = useState<OpportunityCategory>('full_time');
  const [oppWorkMode, setOppWorkMode] = useState<'remote' | 'hybrid' | 'onsite'>('hybrid');
  const [oppLocation, setOppLocation] = useState('New York / Remote');
  const [oppComp, setOppComp] = useState('$160k - $195k');
  const [oppSkills, setOppSkills] = useState('Distributed Telemetry Pipelines, TypeScript & Node Architecture');
  const [oppTransferable, setOppTransferable] = useState('Systems Debugging, Quantitative Modeling');
  const [oppDesc, setOppDesc] = useState('');

  // Create Challenge Form
  const [chTitle, setChTitle] = useState('');
  const [chDomain, setChDomain] = useState('Distributed Systems');
  const [chDifficulty, setChDifficulty] = useState<'foundational' | 'intermediate' | 'advanced'>('intermediate');
  const [chSkills, setChSkills] = useState('Distributed Telemetry Pipelines, Multi-Tenant Security Modeling');
  const [chBrief, setChBrief] = useState('');
  const [chReward, setChReward] = useState('Verified Credential + Technical Panel');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    loadOverview();
  }, []);

  async function loadOverview() {
    setLoading(true);
    try {
      const res = await apiFetch<{
        opportunities: EmployerOpportunity[];
        pipeline: ApplicationRecord[];
        candidates: TalentCandidate[];
      }>('/api/employer/overview');
      setOpportunities(res.opportunities);
      setPipeline(res.pipeline);
      setCandidates(res.candidates);
      if (res.candidates.length >= 2 && compareIds.length === 0) {
        setCompareIds([res.candidates[0].id, res.candidates[1].id]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load employer overview.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStageChange(applicationId: number, status: string) {
    setError(null);
    try {
      await apiFetch(`/api/employer/applications/${applicationId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessage(`Candidate pipeline stage updated to "${status}".`);
      await loadOverview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update stage.');
    }
  }

  async function handleCreateOpportunity(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch('/api/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          orgName: oppOrg,
          title: oppTitle,
          category: oppCategory,
          workMode: oppWorkMode,
          location: oppLocation,
          compensation: oppComp,
          requiredSkills: oppSkills.split(',').map((s) => s.trim()).filter(Boolean),
          transferableSkills: oppTransferable.split(',').map((s) => s.trim()).filter(Boolean),
          description: oppDesc,
        }),
      });
      setOppTitle('');
      setOppDesc('');
      setMessage('Opportunity published to the live Opportunity Intelligence Engine.');
      await loadOverview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create opportunity.');
    }
  }

  async function handleCreateChallenge(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch('/api/challenges', {
        method: 'POST',
        body: JSON.stringify({
          orgName: oppOrg,
          title: chTitle,
          domain: chDomain,
          difficulty: chDifficulty,
          skillsTested: chSkills.split(',').map((s) => s.trim()).filter(Boolean),
          promptBrief: chBrief,
          rewardOrOutcome: chReward,
        }),
      });
      setChTitle('');
      setChBrief('');
      setMessage('Employer-sponsored challenge published for candidate verification.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create challenge.');
    }
  }

  function toggleCompare(id: number) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const filteredCandidates = candidates.filter((c) => {
    if (emergingOnly && c.yearsExperience > 3) return false;
    if (skillFilter.trim()) {
      const q = skillFilter.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.headline.toLowerCase().includes(q) ||
        c.skills.some((s) => s.name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const comparedCandidates = candidates.filter((c) => compareIds.includes(c.id));

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Employer Talent Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover candidates by verified work evidence and potential rather than keyword resumes.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('discovery')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'discovery' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Talent Discovery
          </button>
          <button
            type="button"
            onClick={() => setSubTab('pipeline')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'pipeline' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Hiring Pipeline ({pipeline.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('create')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'create' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Publish Role / Challenge
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {message}
        </div>
      )}

      {/* Metrics Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Discoverable Talent</span>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {candidates.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Active Openings</span>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {opportunities.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Candidates in Pipeline</span>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {pipeline.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Avg. Candidate Readiness</span>
          <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {candidates.length
              ? Math.round(candidates.reduce((s, c) => s + c.readinessScore, 0) / candidates.length)
              : 0}
            %
          </p>
        </div>
      </div>

      {subTab === 'discovery' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                placeholder="Filter talent by verified skill or domain..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-xs focus:border-blue-700 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setEmergingOnly((p) => !p)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                emergingOnly
                  ? 'border-blue-700 bg-blue-50 text-blue-800'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {emergingOnly ? 'Showing Emerging Talent (≤ 3 yrs)' : 'Filter: Emerging University & Early Talent'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 lg:col-span-2">
                Loading candidate evidence profiles...
              </div>
            ) : (
              filteredCandidates.map((cand) => {
                const isCompared = compareIds.includes(cand.id);
                return (
                  <article
                    key={cand.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          {cand.avatarUrl ? (
                            <img
                              src={cand.avatarUrl}
                              alt={cand.name}
                              referrerPolicy="no-referrer"
                              className="h-11 w-11 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 font-display text-sm font-bold text-slate-700 shrink-0">
                              {cand.name
                                .split(' ')
                                .map((n) => n[0])
                                .join('')
                                .slice(0, 2)}
                            </div>
                          )}
                          <div>
                            <h2 className="font-display text-base font-semibold text-slate-900">
                              {cand.name}
                            </h2>
                            <p className="text-xs text-slate-500">{cand.headline}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="font-mono text-base font-bold text-blue-700 tabular-nums">
                            {cand.readinessScore}%
                          </span>
                          <p className="text-[11px] text-slate-500">Readiness</p>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-slate-500">
                        {cand.personaType.replace('_', ' ')} · {cand.location} · {cand.yearsExperience} yrs exp ·{' '}
                        <span className="font-medium text-emerald-700">
                          {cand.verifiedChallengeCount} verified challenges
                        </span>
                      </p>

                      <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
                        <p className="font-semibold text-slate-800">Top Verified Capabilities</p>
                        <div className="space-y-1">
                          {cand.skills.slice(0, 4).map((sk) => (
                            <div key={sk.name} className="flex items-center justify-between">
                              <span className="text-slate-700">
                                {sk.name}{' '}
                                {sk.verified && <span className="text-emerald-700 font-medium">· Verified</span>}
                              </span>
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {sk.proficiency}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {cand.projects.length > 0 && (
                        <div className="mt-3 border-t border-slate-100 pt-3 text-xs">
                          <p className="font-semibold text-slate-800">Work Evidence</p>
                          <ul className="mt-1 space-y-1 text-slate-600">
                            {cand.projects.slice(0, 2).map((p) => (
                              <li key={p.id}>
                                <span className="font-medium text-slate-800">{p.title}</span>
                                {p.impactMetric ? ` — ${p.impactMetric}` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="text-xs text-slate-500">Target: {cand.targetRole}</span>
                      <button
                        type="button"
                        onClick={() => toggleCompare(cand.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          isCompared
                            ? 'border-blue-700 bg-blue-50 text-blue-800'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        {isCompared ? 'Selected for Comparison' : 'Compare Fairly'}
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Fair Side-by-Side Candidate Comparison */}
          {comparedCandidates.length === 2 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Fair Evidence Comparison Matrix
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Comparing verified capabilities and demonstrated outcomes side by side.
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 font-semibold">Evaluation Dimension</th>
                      <th className="py-2.5 font-semibold">{comparedCandidates[0].name}</th>
                      <th className="py-2.5 font-semibold">{comparedCandidates[1].name}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 font-medium text-slate-700">Readiness Score</td>
                      <td className="py-3 font-mono font-bold text-slate-900 tabular-nums">
                        {comparedCandidates[0].readinessScore}%
                      </td>
                      <td className="py-3 font-mono font-bold text-slate-900 tabular-nums">
                        {comparedCandidates[1].readinessScore}%
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 font-medium text-slate-700">Verified Skills Count</td>
                      <td className="py-3 font-mono tabular-nums">
                        {comparedCandidates[0].skills.filter((s) => s.verified).length}
                      </td>
                      <td className="py-3 font-mono tabular-nums">
                        {comparedCandidates[1].skills.filter((s) => s.verified).length}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 font-medium text-slate-700">Portfolio Artifacts</td>
                      <td className="py-3 font-mono tabular-nums">
                        {comparedCandidates[0].projects.length}
                      </td>
                      <td className="py-3 font-mono tabular-nums">
                        {comparedCandidates[1].projects.length}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 font-medium text-slate-700">Strongest Evidence</td>
                      <td className="py-3 text-slate-600">
                        {comparedCandidates[0].projects[0]?.title || 'No project listed'}
                      </td>
                      <td className="py-3 text-slate-600">
                        {comparedCandidates[1].projects[0]?.title || 'No project listed'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {subTab === 'pipeline' && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Active Hiring Pipelines
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Advance candidates based on capability alignment and verified project artifacts.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 font-semibold">Candidate</th>
                  <th className="py-2.5 font-semibold">Opportunity</th>
                  <th className="py-2.5 font-semibold">Attached Evidence</th>
                  <th className="py-2.5 font-semibold text-right">Match</th>
                  <th className="py-2.5 font-semibold text-right">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pipeline.map((app) => (
                  <tr key={app.id}>
                    <td className="py-3.5 pr-3">
                      <p className="font-semibold text-slate-900">{app.candidateName}</p>
                      <p className="text-[11px] text-slate-500">{app.candidateHeadline}</p>
                    </td>
                    <td className="py-3.5 pr-3 font-medium text-slate-800">{app.opportunityTitle}</td>
                    <td className="py-3.5 pr-3 max-w-xs text-slate-600">
                      {app.coverEvidence || app.matchRationale}
                    </td>
                    <td className="py-3.5 pr-3 text-right font-mono font-bold text-blue-700 tabular-nums">
                      {app.matchScore}%
                    </td>
                    <td className="py-3.5 text-right">
                      <select
                        value={app.status}
                        onChange={(e) => handleStageChange(app.id, e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                      >
                        <option value="applied">Applied</option>
                        <option value="reviewing">Reviewing</option>
                        <option value="assessment">Assessment</option>
                        <option value="interview">Interview</option>
                        <option value="offer">Offer</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {pipeline.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No candidates in pipeline yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'create' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateOpportunity}
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Create Structured Hiring Requirement
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Organization</label>
                <input
                  required
                  value={oppOrg}
                  onChange={(e) => setOppOrg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Opportunity Format</label>
                <select
                  value={oppCategory}
                  onChange={(e) => setOppCategory(e.target.value as OpportunityCategory)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="full_time">Full-Time</option>
                  <option value="internship">Internship</option>
                  <option value="apprenticeship">Apprenticeship</option>
                  <option value="freelance">Freelance Project</option>
                  <option value="research">Research Opportunity</option>
                  <option value="hackathon">Hackathon</option>
                  <option value="fellowship">Fellowship</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Role / Opportunity Title</label>
              <input
                required
                value={oppTitle}
                onChange={(e) => setOppTitle(e.target.value)}
                placeholder="e.g. Distributed Telemetry Systems Architect"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Work Mode</label>
                <select
                  value={oppWorkMode}
                  onChange={(e) => setOppWorkMode(e.target.value as 'remote' | 'hybrid' | 'onsite')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">Onsite</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Location</label>
                <input
                  value={oppLocation}
                  onChange={(e) => setOppLocation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Compensation</label>
                <input
                  value={oppComp}
                  onChange={(e) => setOppComp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Required Capabilities</label>
              <input
                value={oppSkills}
                onChange={(e) => setOppSkills(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Transferable Adjacent Skills</label>
              <input
                value={oppTransferable}
                onChange={(e) => setOppTransferable(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Outcome-Focused Description</label>
              <textarea
                required
                rows={3}
                value={oppDesc}
                onChange={(e) => setOppDesc(e.target.value)}
                placeholder="Describe what the builder will ship in their first 90 days..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Publish Opportunity
            </button>
          </form>

          <form
            onSubmit={handleCreateChallenge}
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Sponsor a Real-World Skill Challenge
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Challenge Title</label>
              <input
                required
                value={chTitle}
                onChange={(e) => setChTitle(e.target.value)}
                placeholder="e.g. Build a Deterministic Rate-Limiting Broker"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Domain</label>
                <input
                  value={chDomain}
                  onChange={(e) => setChDomain(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Difficulty</label>
                <select
                  value={chDifficulty}
                  onChange={(e) =>
                    setChDifficulty(e.target.value as 'foundational' | 'intermediate' | 'advanced')
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="foundational">Foundational</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Skills Evaluated</label>
              <input
                value={chSkills}
                onChange={(e) => setChSkills(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Reward / Hiring Fast-Track</label>
              <input
                value={chReward}
                onChange={(e) => setChReward(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Technical Problem Brief</label>
              <textarea
                required
                rows={4}
                value={chBrief}
                onChange={(e) => setChBrief(e.target.value)}
                placeholder="Specify the constraints, failure modes, and evaluation criteria..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Launch Sponsored Challenge
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
