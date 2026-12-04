import React, { useState } from 'react';
import { CheckCircle2, Download, ExternalLink, FileText, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { ProjectRecord, SkillRecord, UserProfile } from '../shared/types.ts';

interface LivingPortfolioViewProps {
  user: UserProfile;
  skills: SkillRecord[];
  projects: ProjectRecord[];
  onRefresh: () => Promise<void>;
}

export const LivingPortfolioView: React.FC<LivingPortfolioViewProps> = ({
  user,
  skills,
  projects,
  onRefresh,
}) => {
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [title, setTitle] = useState('');
  const [rolePlayed, setRolePlayed] = useState('');
  const [impactMetric, setImpactMetric] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [artifactUrl, setArtifactUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [savingProject, setSavingProject] = useState(false);

  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState('Engineering');
  const [skillProficiency, setSkillProficiency] = useState(75);
  const [savingSkill, setSavingSkill] = useState(false);

  const [resumeTarget, setResumeTarget] = useState(user.targetRole || '');
  const [tailoredMarkdown, setTailoredMarkdown] = useState('');
  const [generatingResume, setGeneratingResume] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAddProject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavingProject(true);
    try {
      const skillsUsed = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          title,
          summary,
          rolePlayed,
          impactMetric,
          skillsUsed,
          artifactUrl,
        }),
      });
      setTitle('');
      setRolePlayed('');
      setImpactMetric('');
      setSkillsInput('');
      setArtifactUrl('');
      setSummary('');
      setShowProjectForm(false);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save project evidence.');
    } finally {
      setSavingProject(false);
    }
  }

  async function handleDeleteProject(id: number) {
    await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleAddSkill(e: React.FormEvent) {
    e.preventDefault();
    if (!skillName.trim()) return;
    setError(null);
    setSavingSkill(true);
    try {
      await apiFetch('/api/skills', {
        method: 'POST',
        body: JSON.stringify({
          name: skillName,
          category: skillCategory,
          proficiency: skillProficiency,
        }),
      });
      setSkillName('');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add skill.');
    } finally {
      setSavingSkill(false);
    }
  }

  async function handleDeleteSkill(id: number) {
    await apiFetch(`/api/skills/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleGenerateTailoredResume(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGeneratingResume(true);
    try {
      const res = await apiFetch<{ markdown: string }>('/api/ai/tailor-resume', {
        method: 'POST',
        body: JSON.stringify({ targetContext: resumeTarget || user.targetRole }),
      });
      setTailoredMarkdown(res.markdown);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate tailored brief.');
    } finally {
      setGeneratingResume(false);
    }
  }

  function handleDownloadMarkdown() {
    if (!tailoredMarkdown) return;
    const blob = new Blob([tailoredMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${user.name.toLowerCase().replace(/\s+/g, '-')}-evidence-brief.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      {/* Living Identity Banner */}
      <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 font-display text-lg font-bold text-slate-700 shrink-0">
              {user.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">{user.name}</h1>
            <p className="text-sm text-slate-600">{user.headline || user.currentRole}</p>
            <p className="mt-1 text-xs text-slate-500">
              {user.location} · {user.yearsExperience} yrs experience · {projects.length} evidence artifacts
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowProjectForm((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Plus className="h-4 w-4" />
          {showProjectForm ? 'Close Form' : 'Add Work Evidence'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Add Project Evidence Form */}
      {showProjectForm && (
        <form
          onSubmit={handleAddProject}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900">
            Publish Real-World Work Evidence
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Project or Initiative Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Multi-Region Event Replay Engine"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Role Played</label>
              <input
                required
                value={rolePlayed}
                onChange={(e) => setRolePlayed(e.target.value)}
                placeholder="e.g. Lead Infrastructure Engineer"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Measured Impact Metric</label>
              <input
                value={impactMetric}
                onChange={(e) => setImpactMetric(e.target.value)}
                placeholder="e.g. Cut p99 ingestion latency by 42%"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Skills Demonstrated (comma-separated)</label>
              <input
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="TypeScript, Distributed Telemetry Pipelines"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Public Repository or Artifact URL (optional)</label>
              <input
                type="url"
                value={artifactUrl}
                onChange={(e) => setArtifactUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Architecture & Execution Summary</label>
              <textarea
                required
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Explain the problem, technical trade-offs, and verifiable outcomes."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProject}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {savingProject ? 'Saving Evidence...' : 'Save to Living Portfolio'}
            </button>
          </div>
        </form>
      )}

      {/* Living Projects Grid */}
      <section>
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Demonstrated Projects & Outcomes
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Each artifact automatically updates your verified capability profile.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {projects.map((project) => (
            <article
              key={project.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              <div>
                {project.imageUrl && (
                  <div className="h-44 w-full border-b border-slate-200 bg-slate-100">
                    <img
                      src={project.imageUrl}
                      alt={project.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        {project.rolePlayed}
                        <span className="mx-1.5">·</span>
                        <span
                          className={
                            project.verifiedStatus === 'verified'
                              ? 'font-medium text-emerald-700'
                              : project.verifiedStatus === 'peer_reviewed'
                              ? 'font-medium text-blue-700'
                              : 'text-slate-500'
                          }
                        >
                          {project.verifiedStatus.replace('_', ' ')}
                        </span>
                      </p>
                      <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                        {project.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(project.id)}
                      aria-label="Delete project"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{project.summary}</p>

                  {project.impactMetric && (
                    <p className="mt-3 text-xs font-semibold text-slate-900">
                      Impact: <span className="font-normal text-slate-700">{project.impactMetric}</span>
                    </p>
                  )}

                  {project.skillsUsed.length > 0 && (
                    <p className="mt-3 text-xs text-slate-500">
                      Capabilities: {project.skillsUsed.join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs">
                <span className="text-slate-500 truncate max-w-[75%]">{project.evidenceNotes}</span>
                {project.artifactUrl && (
                  <a
                    href={project.artifactUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline shrink-0"
                  >
                    Artifact
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </article>
          ))}

          {projects.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center lg:col-span-2">
              <p className="text-sm font-semibold text-slate-900">No work evidence published yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Add your first project or architecture write-up to move beyond a static resume.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Skills Inventory + Tailored Resume Generator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Capability Inventory
          </h2>
          <form onSubmit={handleAddSkill} className="mt-4 space-y-3 border-b border-slate-200 pb-4">
            <input
              required
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Add capability (e.g. GraphQL Federation)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-blue-700 focus:outline-none"
              >
                <option value="Engineering">Engineering</option>
                <option value="AI Architecture">AI Architecture</option>
                <option value="Systems">Systems</option>
                <option value="Data">Data</option>
                <option value="Leadership">Leadership</option>
                <option value="Product">Product</option>
              </select>
              <input
                type="number"
                min={10}
                max={100}
                value={skillProficiency}
                onChange={(e) => setSkillProficiency(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono tabular-nums focus:border-blue-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingSkill}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
            >
              {savingSkill ? 'Adding...' : 'Add Capability'}
            </button>
          </form>

          <div className="mt-4 divide-y divide-slate-100">
            {skills.map((sk) => (
              <div key={sk.id} className="flex items-center justify-between py-2.5 text-xs">
                <div className="min-w-0 pr-3">
                  <p className="font-medium text-slate-900 truncate">{sk.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {sk.category} ·{' '}
                    {sk.verified ? (
                      <span className="text-emerald-700 font-medium">Verified ({sk.evidenceCount})</span>
                    ) : (
                      'Unverified'
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {sk.proficiency}%
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteSkill(sk.id)}
                    aria-label="Remove skill"
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* On-Demand Tailored Resume / Executive Brief */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                On-Demand Tailored Resume & Evidence Brief
              </h2>
            </div>
            {tailoredMarkdown && (
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export Markdown
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Synthesizes a role-specific narrative grounded exclusively in your verified projects and metrics.
          </p>

          <form onSubmit={handleGenerateTailoredResume} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              value={resumeTarget}
              onChange={(e) => setResumeTarget(e.target.value)}
              placeholder="Target role or organization (e.g. Staff AI Systems Architect at Helix)"
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-xs focus:border-blue-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={generatingResume}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {generatingResume ? 'Synthesizing...' : 'Generate Tailored Brief'}
            </button>
          </form>

          {tailoredMarkdown ? (
            <div className="mt-4 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-4">
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
                {tailoredMarkdown}
              </pre>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-6 text-xs text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-slate-400 shrink-0" />
              Enter any target role or opportunity above to generate a custom evidence-backed profile brief.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
