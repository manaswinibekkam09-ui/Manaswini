import React, { useEffect, useState } from 'react';
import { GraduationCap, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { InstitutionCohort } from '../shared/types.ts';

interface StudentSnapshot {
  id: number;
  name: string;
  personaType: string;
  headline: string;
  targetRole: string;
  readinessScore: number;
}

export const InstitutionHubView: React.FC = () => {
  const [cohorts, setCohorts] = useState<InstitutionCohort[]>([]);
  const [students, setStudents] = useState<StudentSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [cohortName, setCohortName] = useState('');
  const [gradYear, setGradYear] = useState(2027);
  const [studentCount, setStudentCount] = useState(80);
  const [avgReadiness, setAvgReadiness] = useState(76);
  const [topGaps, setTopGaps] = useState('Distributed Telemetry, Automated Testing');
  const [placementRate, setPlacementRate] = useState(82);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiFetch<{ cohorts: InstitutionCohort[]; students: StudentSnapshot[] }>(
        '/api/institution/overview'
      );
      setCohorts(res.cohorts);
      setStudents(res.students);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load institution analytics.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddCohort(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/institution/cohorts', {
        method: 'POST',
        body: JSON.stringify({
          cohortName,
          graduationYear: gradYear,
          studentCount,
          avgReadiness,
          topGapSkills: topGaps.split(',').map((s) => s.trim()).filter(Boolean),
          placementRate,
        }),
      });
      setCohortName('');
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create cohort.');
    }
  }

  const totalStudents = cohorts.reduce((sum, c) => sum + c.studentCount, 0);
  const overallReadiness = cohorts.length
    ? Math.round(cohorts.reduce((sum, c) => sum + c.avgReadiness, 0) / cohorts.length)
    : 0;
  const avgPlacement = cohorts.length
    ? Math.round(cohorts.reduce((sum, c) => sum + c.placementRate, 0) / cohorts.length)
    : 0;

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          University & Institution Employability Intelligence
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Track cohort placement readiness, pinpoint industry skill gaps, and connect students to verified challenges.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Tracked Students</span>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {totalStudents}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Mean Placement Readiness</span>
          <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {overallReadiness}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs text-slate-500">Projected Placement Rate</span>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {avgPlacement}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-blue-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Cohort Skill Gap & Placement Telemetry
            </h2>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 font-semibold">Cohort</th>
                  <th className="py-2.5 font-semibold text-right">Students</th>
                  <th className="py-2.5 font-semibold">Top Industry Skill Gaps</th>
                  <th className="py-2.5 font-semibold text-right">Readiness</th>
                  <th className="py-2.5 font-semibold text-right">Placement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Loading cohorts...
                    </td>
                  </tr>
                ) : (
                  cohorts.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{c.cohortName}</p>
                        <p className="text-[11px] text-slate-500">Class of {c.graduationYear}</p>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums">{c.studentCount}</td>
                      <td className="py-3 pr-3 text-amber-800">{c.topGapSkills.join(' · ')}</td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                        {c.avgReadiness}%
                      </td>
                      <td className="py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {c.placementRate}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <form
          onSubmit={handleAddCohort}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 lg:col-span-4"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-blue-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Register New Cohort
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Program / Cohort Name</label>
            <input
              required
              value={cohortName}
              onChange={(e) => setCohortName(e.target.value)}
              placeholder="e.g. B.S. Robotics & Autonomy"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Grad Year</label>
              <input
                type="number"
                value={gradYear}
                onChange={(e) => setGradYear(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Student Count</label>
              <input
                type="number"
                value={studentCount}
                onChange={(e) => setStudentCount(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Readiness %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={avgReadiness}
                onChange={(e) => setAvgReadiness(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Placement %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={placementRate}
                onChange={(e) => setPlacementRate(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Top Gap Skills</label>
            <input
              value={topGaps}
              onChange={(e) => setTopGaps(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-blue-700 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Save Cohort Analytics
          </button>
        </form>
      </div>

      {/* Student Career Development Roster */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Student & Graduate Career Readiness Roster
        </h2>
        <div className="mt-4 divide-y divide-slate-100">
          {students.map((st) => (
            <div key={st.id} className="flex items-center justify-between py-3 text-xs">
              <div>
                <p className="font-semibold text-slate-900">{st.name}</p>
                <p className="text-slate-500">
                  {st.personaType} · Target: {st.targetRole || 'Exploring'}
                </p>
              </div>
              <span className="font-mono font-bold text-blue-700 tabular-nums">
                {st.readinessScore}% readiness
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
