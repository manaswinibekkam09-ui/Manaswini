import React, { useState } from 'react';
import { ArrowRight, Compass, RefreshCw, ShieldCheck, TrendingUp } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type {
  ApplicationRecord,
  CareerIntelligenceReport,
  ProjectRecord,
  RoadmapItem,
  SkillRecord,
  UserProfile,
} from '../shared/types.ts';

interface CareerIntelligenceViewProps {
  user: UserProfile;
  skills: SkillRecord[];
  projects: ProjectRecord[];
  roadmap: RoadmapItem[];
  applications: ApplicationRecord[];
  report: CareerIntelligenceReport | null;
  onReportUpdated: (report: CareerIntelligenceReport, readinessScore: number) => void;
  onNavigate: (tab: string) => void;
  onCreateRoadmapForRole: (targetRole: string) => Promise<void>;
}

export const CareerIntelligenceView: React.FC<CareerIntelligenceViewProps> = ({
  user,
  skills,
  projects,
  roadmap,
  applications,
  report,
  onReportUpdated,
  onNavigate,
  onCreateRoadmapForRole,
}) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [buildingRole, setBuildingRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verifiedSkillsCount = skills.filter((s) => s.verified).length;
  const completedRoadmapCount = roadmap.filter((r) => r.status === 'completed').length;

  async function handleRunIntelligence() {
    setError(null);
    setAnalyzing(true);
    try {
      const res = await apiFetch<{ report: CareerIntelligenceReport; readinessScore: number }>(
        '/api/ai/career-intelligence',
        { method: 'POST' }
      );
      onReportUpdated(res.report, res.readinessScore);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to run Career Intelligence analysis.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleBuildRoadmap(roleTitle: string) {
    setError(null);
    setBuildingRole(roleTitle);
    try {
      await onCreateRoadmapForRole(roleTitle);
      onNavigate('roadmap');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate roadmap for selected role.');
    } finally {
      setBuildingRole(null);
    }
  }

  // Crisp SVG readiness ring math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.min(100, Math.max(0, user.readinessScore));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  return (
    <div className="space-y-8">
      {/* Header & Action */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Career Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Target direction: <span className="font-medium text-slate-900">{user.targetRole || 'Not specified yet'}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>{user.personaType.replace('_', ' ')}</span>
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('copilot')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Open Career Copilot
          </button>
          <button
            type="button"
            onClick={handleRunIntelligence}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Analyzing Capabilities...' : 'Refresh Career Intelligence'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Top Metrics & Readiness Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex items-center gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="relative h-28 w-28 shrink-0">
            <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="8"
              />
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {clampedScore}
              </span>
              <span className="text-[11px] font-medium text-slate-500">Readiness</span>
            </div>
          </div>

          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Evidence-Calibrated Readiness
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {report?.executiveSummary ||
                'Run Career Intelligence to synthesize your verified skills, projects, and trajectory gaps.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-7">
          <button
            type="button"
            onClick={() => onNavigate('portfolio')}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-slate-300 transition-colors"
          >
            <span className="text-xs font-medium text-slate-500">Verified Skills</span>
            <div className="mt-3">
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {verifiedSkillsCount}/{skills.length}
              </span>
              <p className="mt-1 text-[11px] text-emerald-700 font-medium">Backed by artifacts</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('portfolio')}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-slate-300 transition-colors"
          >
            <span className="text-xs font-medium text-slate-500">Work Evidence</span>
            <div className="mt-3">
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {projects.length}
              </span>
              <p className="mt-1 text-[11px] text-slate-500">Live portfolio cases</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('roadmap')}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-slate-300 transition-colors"
          >
            <span className="text-xs font-medium text-slate-500">Roadmap Progress</span>
            <div className="mt-3">
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {completedRoadmapCount}/{roadmap.length}
              </span>
              <p className="mt-1 text-[11px] text-slate-500">Milestones completed</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('opportunities')}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-slate-300 transition-colors"
          >
            <span className="text-xs font-medium text-slate-500">Active Pipelines</span>
            <div className="mt-3">
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {applications.length}
              </span>
              <p className="mt-1 text-[11px] text-blue-700 font-medium">View matched roles</p>
            </div>
          </button>
        </div>
      </div>

      {/* Predicted Career Directions */}
      {report ? (
        <>
          <section>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Predicted Career Directions Beyond Current Title
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Trajectories inferred from verified capabilities, project outcomes, and adjacent domain fit.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {report.predictedDirections.map((dir) => (
                <div
                  key={dir.roleTitle}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-base font-semibold text-slate-900 leading-snug">
                        {dir.roleTitle}
                      </h3>
                      <span className="font-mono text-sm font-bold text-blue-700 tabular-nums shrink-0">
                        {dir.fitPercentage}% fit
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{dir.timeframe}</p>
                    <p className="mt-3 text-xs leading-relaxed text-slate-600">{dir.rationale}</p>

                    {dir.missingSkills.length > 0 && (
                      <div className="mt-4 border-t border-slate-100 pt-3">
                        <p className="text-[11px] font-semibold text-slate-700">Skills to bridge:</p>
                        <p className="mt-1 text-xs text-amber-700">
                          {dir.missingSkills.join(' · ')}
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleBuildRoadmap(dir.roleTitle)}
                    disabled={buildingRole === dir.roleTitle}
                    className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:border-blue-700 hover:text-blue-700 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {buildingRole === dir.roleTitle ? 'Generating Roadmap...' : 'Generate Skill-Gap Roadmap'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Hidden Talents & Transferable Skills */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Hidden Talents Detected
                </h2>
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {report.hiddenTalents.map((item) => (
                  <div key={item.talent} className="py-3.5 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-slate-900">{item.talent}</p>
                    <p className="mt-1 text-xs text-slate-600">
                      <span className="font-medium text-slate-800">Evidence:</span> {item.evidence}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{item.whyItMatters}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Transferable Capability Bridges
                </h2>
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {report.transferableSkills.map((ts) => (
                  <div key={ts.skill} className="py-3.5 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-slate-900">{ts.skill}</p>
                    <p className="mt-1 text-xs text-slate-600">
                      {ts.fromDomain} <span className="mx-1.5 text-slate-400">→</span>{' '}
                      <span className="font-medium text-blue-700">{ts.toDomain}</span>
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 border-t border-slate-200 pt-4">
                <h3 className="text-xs font-semibold text-slate-900">Immediate Action Plan</h3>
                <ul className="mt-2 space-y-2">
                  {report.actionPlan.map((step, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Compass className="mx-auto h-8 w-8 text-blue-700" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
            Generate your AI Career Intelligence baseline
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
            Analyze your skills, work evidence, and ambitions to uncover hidden talents, transferable strengths,
            and realistic directions beyond your current title.
          </p>
          <button
            type="button"
            onClick={handleRunIntelligence}
            disabled={analyzing}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
          >
            {analyzing ? 'Generating Analysis...' : 'Run Career Intelligence'}
          </button>
        </div>
      )}

      {/* Skill Capability Bar Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Capability & Verification Matrix
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('portfolio')}
            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
          >
            Manage Skills & Evidence
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 font-semibold">Capability</th>
                <th className="py-2.5 font-semibold">Domain</th>
                <th className="py-2.5 font-semibold">Verification Status</th>
                <th className="py-2.5 font-semibold text-right">Evidence</th>
                <th className="py-2.5 font-semibold text-right">Proficiency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {skills.map((skill) => (
                <tr key={skill.id} className="hover:bg-slate-50/70">
                  <td className="py-3 font-medium text-slate-900">{skill.name}</td>
                  <td className="py-3 text-slate-600">{skill.category}</td>
                  <td className="py-3">
                    {skill.verified ? (
                      <span className="font-medium text-emerald-700">Verified · {skill.source}</span>
                    ) : (
                      <span className="text-amber-700">Self-assessed · Needs proof</span>
                    )}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-700">
                    {skill.evidenceCount}
                  </td>
                  <td className="py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {skill.proficiency}%
                  </td>
                </tr>
              ))}
              {skills.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No skills recorded yet. Add your core capabilities in Living Portfolio.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
