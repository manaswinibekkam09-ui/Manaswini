import React, { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, Compass, Search, Send } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { ApplicationRecord, OpportunityCategory, OpportunityRecord } from '../shared/types.ts';

interface OpportunitiesViewProps {
  applications: ApplicationRecord[];
  onRefreshDashboard: () => Promise<void>;
}

const CATEGORIES: Array<{ key: 'all' | OpportunityCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'full_time', label: 'Full-Time' },
  { key: 'internship', label: 'Internships' },
  { key: 'freelance', label: 'Freelance' },
  { key: 'apprenticeship', label: 'Apprenticeships' },
  { key: 'research', label: 'Research' },
  { key: 'hackathon', label: 'Hackathons' },
  { key: 'fellowship', label: 'Fellowships' },
  { key: 'mentorship', label: 'Mentorship' },
  { key: 'collaboration', label: 'Collaborations' },
];

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({
  applications,
  onRefreshDashboard,
}) => {
  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [matchingAi, setMatchingAi] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | OpportunityCategory>('all');
  const [workModeFilter, setWorkModeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeOppId, setActiveOppId] = useState<number | null>(null);
  const [coverEvidence, setCoverEvidence] = useState('');
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadOpportunities();
  }, []);

  async function loadOpportunities() {
    setLoading(true);
    try {
      const res = await apiFetch<{ opportunities: OpportunityRecord[] }>('/api/opportunities');
      setOpportunities(res.opportunities);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load opportunities.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRunAiMatching() {
    setError(null);
    setMatchingAi(true);
    try {
      const res = await apiFetch<{
        matches: Array<{ opportunityId: number; matchScore: number; rationale: string }>;
      }>('/api/ai/opportunity-match', { method: 'POST' });

      const map = new Map(res.matches.map((m) => [m.opportunityId, m]));
      setOpportunities((prev) =>
        prev
          .map((o) => {
            const m = map.get(o.id);
            return m
              ? { ...o, matchScore: m.matchScore, matchRationale: m.rationale }
              : o;
          })
          .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'AI capability matching failed.');
    } finally {
      setMatchingAi(false);
    }
  }

  async function handleApplyOrSave(opp: OpportunityRecord, status: 'saved' | 'applied') {
    setError(null);
    setSubmittingId(opp.id);
    try {
      await apiFetch(`/api/opportunities/${opp.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          matchScore: opp.matchScore ?? 80,
          matchRationale: opp.matchRationale ?? 'Capability and transferable skill alignment.',
          coverEvidence: status === 'applied' ? coverEvidence : '',
        }),
      });
      setActiveOppId(null);
      setCoverEvidence('');
      await onRefreshDashboard();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setSubmittingId(null);
    }
  }

  const filtered = opportunities.filter((o) => {
    if (categoryFilter !== 'all' && o.category !== categoryFilter) return false;
    if (workModeFilter !== 'all' && o.workMode !== workModeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        o.title.toLowerCase().includes(q) ||
        o.orgName.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const appByOppId = new Map(applications.map((a) => [a.opportunityId, a]));

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Opportunity Intelligence Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Matched on verified work evidence, transferable skills, and growth trajectory—never just job titles.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunAiMatching}
          disabled={matchingAi || loading}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Compass className="h-3.5 w-3.5" />
          {matchingAi ? 'Evaluating Capability Fit...' : 'Deep AI Match & Explain'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roles, skills, labs, hackathons..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
            {['all', 'remote', 'hybrid', 'onsite'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setWorkModeFilter(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  workModeFilter === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'all' ? 'Any Mode' : mode}
              </button>
            ))}
          </div>
        </div>

        {/* Category Segmented Bar */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategoryFilter(cat.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Opportunity Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 lg:col-span-2">
            Loading live opportunities...
          </div>
        )}

        {!loading &&
          filtered.map((opp) => {
            const existingApp = appByOppId.get(opp.id);
            const isApplying = activeOppId === opp.id;

            return (
              <article
                key={opp.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        {opp.orgName} · {opp.category.replace('_', ' ')} · {opp.workMode} ·{' '}
                        {opp.verified ? (
                          <span className="font-medium text-emerald-700">Verified</span>
                        ) : (
                          'Pending review'
                        )}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-semibold text-slate-900">
                        {opp.title}
                      </h2>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono text-lg font-bold text-blue-700 tabular-nums">
                        {opp.matchScore ?? 75}%
                      </span>
                      <p className="text-[11px] text-slate-500">Match</p>
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    {opp.location} {opp.compensation ? `· ${opp.compensation}` : ''}
                  </p>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600">{opp.description}</p>

                  {opp.matchRationale && (
                    <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50/60 p-3 text-xs text-slate-700">
                      <span className="font-semibold text-blue-900">Why this fits: </span>
                      {opp.matchRationale}
                    </div>
                  )}

                  <div className="mt-4 space-y-1 text-xs text-slate-500">
                    <p>
                      <span className="font-medium text-slate-700">Core capabilities:</span>{' '}
                      {opp.requiredSkills.join(' · ')}
                    </p>
                    {opp.transferableSkills.length > 0 && (
                      <p>
                        <span className="font-medium text-slate-700">Transferable bridges:</span>{' '}
                        {opp.transferableSkills.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  {existingApp && existingApp.status !== 'saved' ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Pipeline stage: {existingApp.status}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {existingApp.matchScore}% match
                      </span>
                    </div>
                  ) : isApplying ? (
                    <div className="space-y-3">
                      <textarea
                        rows={2}
                        value={coverEvidence}
                        onChange={(e) => setCoverEvidence(e.target.value)}
                        placeholder="Highlight the specific verified project or challenge credential you want reviewed..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveOppId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyOrSave(opp, 'applied')}
                          disabled={submittingId === opp.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {submittingId === opp.id ? 'Submitting...' : 'Submit Evidence'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleApplyOrSave(opp, 'saved')}
                        disabled={submittingId === opp.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        {existingApp?.status === 'saved' ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveOppId(opp.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                      >
                        Apply with Work Evidence
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}

        {!loading && filtered.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 lg:col-span-2">
            No opportunities match your current filters. Try clearing your search or selecting All categories.
          </div>
        )}
      </div>
    </div>
  );
};
