import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, Clock, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { RoadmapItem, SkillRecord, UserProfile } from '../shared/types.ts';

interface RoadmapViewProps {
  user: UserProfile;
  skills: SkillRecord[];
  roadmap: RoadmapItem[];
  onRefresh: () => Promise<void>;
  onNavigate: (tab: string) => void;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  user,
  skills,
  roadmap,
  onRefresh,
  onNavigate,
}) => {
  const [targetRole, setTargetRole] = useState(user.targetRole || '');
  const [generating, setGenerating] = useState(false);
  const [gapSummary, setGapSummary] = useState<string | null>(null);
  const [missingCompetencies, setMissingCompetencies] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newSkillFocus, setNewSkillFocus] = useState('');
  const [newType, setNewType] = useState<'project' | 'challenge' | 'study' | 'mentorship'>('project');
  const [newHours, setNewHours] = useState(8);
  const [adding, setAdding] = useState(false);

  const completedCount = roadmap.filter((r) => r.status === 'completed').length;
  const totalHours = roadmap.reduce((sum, r) => sum + r.estimatedHours, 0);

  async function handleGenerateRoadmap(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const res = await apiFetch<{
        gapSummary: string;
        missingCompetencies: string[];
      }>('/api/ai/skill-gap-roadmap', {
        method: 'POST',
        body: JSON.stringify({ targetRole: targetRole || user.targetRole }),
      });
      setGapSummary(res.gapSummary);
      setMissingCompetencies(res.missingCompetencies ?? []);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleCycleStatus(item: RoadmapItem) {
    const nextStatus =
      item.status === 'planned'
        ? 'in_progress'
        : item.status === 'in_progress'
        ? 'completed'
        : 'planned';
    await apiFetch(`/api/roadmap/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await onRefresh();
  }

  async function handleDelete(id: number) {
    await apiFetch(`/api/roadmap/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdding(true);
    try {
      await apiFetch('/api/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          skillFocus: newSkillFocus || 'Core Capability',
          type: newType,
          estimatedHours: newHours,
          targetRole: targetRole || user.targetRole,
        }),
      });
      setNewTitle('');
      setNewSkillFocus('');
      await onRefresh();
    } finally {
      setAdding(false);
    }
  }

  const weakSkills = skills.filter((s) => s.proficiency < 75 || !s.verified);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            AI Skill Gap & Growth Roadmap
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Every milestone connects directly to portfolio evidence, industry challenges, or mentorship.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs">
          <div>
            <span className="text-slate-500">Completed</span>
            <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
              {completedCount}/{roadmap.length}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Planned Effort</span>
            <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
              {totalHours} hrs
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* AI Skill Gap Analyzer */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Generate Personalized Gap-Closing Roadmap
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Compare your verified capabilities against any target role to generate actionable work milestones.
        </p>

        <form onSubmit={handleGenerateRoadmap} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            required
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Target role (e.g. Principal AI Systems Architect)"
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={generating}
            className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {generating ? 'Analyzing Skill Gaps...' : 'Analyze Gaps & Build Roadmap'}
          </button>
        </form>

        {gapSummary && (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="text-xs leading-relaxed text-slate-700">{gapSummary}</p>
            {missingCompetencies.length > 0 && (
              <p className="mt-2 text-xs text-amber-700">
                <span className="font-semibold">Priority skill gaps:</span> {missingCompetencies.join(' · ')}
              </p>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Roadmap Timeline */}
        <section className="space-y-4 lg:col-span-8">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Active Milestones
          </h2>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {roadmap.map((item) => (
              <div key={item.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleCycleStatus(item)}
                    aria-label="Toggle milestone progress"
                    className="mt-0.5 shrink-0 text-slate-500 hover:text-blue-700"
                  >
                    {item.status === 'completed' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : item.status === 'in_progress' ? (
                      <Clock className="h-5 w-5 text-blue-700" />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-300" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {item.type} · {item.skillFocus} ·{' '}
                      <span className="font-mono tabular-nums">{item.estimatedHours}h</span> ·{' '}
                      <span
                        className={
                          item.status === 'completed'
                            ? 'font-medium text-emerald-700'
                            : item.status === 'in_progress'
                            ? 'font-medium text-blue-700'
                            : 'text-slate-500'
                        }
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                    </p>
                    <h3
                      className={`mt-1 font-display text-sm font-semibold ${
                        item.status === 'completed' ? 'text-slate-500 line-through' : 'text-slate-900'
                      }`}
                    >
                      {item.title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onNavigate(item.outcomeLink || 'challenges')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap"
                  >
                    Open {item.outcomeLink || 'workspace'}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete milestone"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            {roadmap.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                No milestones yet. Use the Skill Gap Analyzer above or add a custom milestone.
              </div>
            )}
          </div>
        </section>

        {/* Custom Milestone & Gaps Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          <form onSubmit={handleAddMilestone} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Add Custom Milestone
            </h3>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Milestone title"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
            />
            <input
              value={newSkillFocus}
              onChange={(e) => setNewSkillFocus(e.target.value)}
              placeholder="Skill focus (e.g. Rust Workers)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as 'project' | 'challenge' | 'study' | 'mentorship')}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="project">Project</option>
                <option value="challenge">Challenge</option>
                <option value="study">Targeted Study</option>
                <option value="mentorship">Mentorship</option>
              </select>
              <input
                type="number"
                min={1}
                max={120}
                value={newHours}
                onChange={(e) => setNewHours(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {adding ? 'Adding...' : 'Add to Roadmap'}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Skills Needing Verification
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Turn self-reported skills into verified evidence through projects or challenges.
            </p>
            <div className="mt-3 divide-y divide-slate-100">
              {weakSkills.map((sk) => (
                <div key={sk.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="font-medium text-slate-800 truncate pr-2">{sk.name}</span>
                  <span className="font-mono text-amber-700 tabular-nums shrink-0">{sk.proficiency}%</span>
                </div>
              ))}
              {weakSkills.length === 0 && (
                <p className="py-3 text-xs text-emerald-700">All listed capabilities have verified proof.</p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
