import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Send } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { ChallengeRecord, ChallengeSubmission } from '../shared/types.ts';

interface ChallengesViewProps {
  submissions: ChallengeSubmission[];
  onRefreshDashboard: () => Promise<void>;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  submissions,
  onRefreshDashboard,
}) => {
  const [challenges, setChallenges] = useState<ChallengeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeChallengeId, setActiveChallengeId] = useState<number | null>(null);
  const [summary, setSummary] = useState('');
  const [artifactUrl, setArtifactUrl] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [latestFeedback, setLatestFeedback] = useState<{
    score: number;
    feedback: string;
    verified: boolean;
    next: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ challenges: ChallengeRecord[] }>('/api/challenges')
      .then((res) => setChallenges(res.challenges))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load challenges.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmitSolution(e: React.FormEvent, challengeId: number) {
    e.preventDefault();
    setError(null);
    setEvaluating(true);
    try {
      const res = await apiFetch<{
        submission: ChallengeSubmission;
        nextRecommendation: string;
      }>(`/api/challenges/${challengeId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ submissionSummary: summary, artifactUrl }),
      });

      setLatestFeedback({
        score: res.submission.rubricScore,
        feedback: res.submission.aiFeedback,
        verified: res.submission.verifiedBadge,
        next: res.nextRecommendation,
      });
      setSummary('');
      setArtifactUrl('');
      setActiveChallengeId(null);
      await onRefreshDashboard();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  }

  const subByChallenge = new Map(submissions.map((s) => [s.challengeId, s]));

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Real-World Skill Challenges
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Demonstrate applied judgment on employer-sponsored briefs. Passing rubric evaluation earns verified skill credentials.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {latestFeedback && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Latest AI Rubric Evaluation
            </h2>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                latestFeedback.verified ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {latestFeedback.score}/100 ·{' '}
              {latestFeedback.verified ? 'Credential Verified' : 'Needs Iteration'}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-700">{latestFeedback.feedback}</p>
          <p className="mt-2 text-xs text-blue-700">
            <span className="font-semibold">Next recommendation:</span> {latestFeedback.next}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 lg:col-span-2">
            Loading industry challenges...
          </div>
        )}

        {!loading &&
          challenges.map((ch) => {
            const existingSub = subByChallenge.get(ch.id);
            const isOpen = activeChallengeId === ch.id;

            return (
              <article
                key={ch.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        {ch.orgName} · {ch.domain} · {ch.difficulty} · Due {ch.deadline}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-semibold text-slate-900">
                        {ch.title}
                      </h2>
                    </div>
                    {existingSub?.verifiedBadge && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                        <Award className="h-4 w-4" />
                        Verified {existingSub.rubricScore}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600">{ch.promptBrief}</p>

                  <div className="mt-4 space-y-1 text-xs text-slate-500">
                    <p>
                      <span className="font-medium text-slate-700">Skills evaluated:</span>{' '}
                      {ch.skillsTested.join(' · ')}
                    </p>
                    <p>
                      <span className="font-medium text-slate-700">Outcome:</span> {ch.rewardOrOutcome}
                    </p>
                  </div>

                  {existingSub && (
                    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Previous Submission Evaluated
                        </span>
                        <span className="font-mono tabular-nums">{existingSub.rubricScore}/100</span>
                      </div>
                      <p className="mt-1.5 text-slate-600">{existingSub.aiFeedback}</p>
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  {isOpen ? (
                    <form onSubmit={(e) => handleSubmitSolution(e, ch.id)} className="space-y-3">
                      <textarea
                        required
                        minLength={20}
                        rows={4}
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        placeholder="Describe your architectural approach, failure handling, benchmarks, and key trade-offs..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
                      />
                      <input
                        type="url"
                        value={artifactUrl}
                        onChange={(e) => setArtifactUrl(e.target.value)}
                        placeholder="Optional GitHub repo or live demo URL (https://...)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveChallengeId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={evaluating}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {evaluating ? 'Evaluating Rubric...' : 'Submit for AI Verification'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveChallengeId(ch.id)}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
                    >
                      {existingSub ? 'Submit Improved Solution' : 'Start Challenge Submission'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
      </div>
    </div>
  );
};
