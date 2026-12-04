import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Layers, ShieldCheck, Users } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import type { PersonaType, UserProfile, UserRole } from '../shared/types.ts';

interface LandingAndAuthProps {
  onAuthenticated: (user: UserProfile) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_workspace_editorial_1796358600813.jpg';

const CORE_QUESTIONS = [
  {
    index: '01.',
    question: 'What am I capable of becoming?',
    answer: 'AI career trajectory modeling reveals hidden talents and adjacent roles beyond your current job title.',
  },
  {
    index: '02.',
    question: 'What opportunities are right for me?',
    answer: 'Jobs, fellowships, apprenticeships, research labs, freelance sprints, and hackathons matched by capability.',
  },
  {
    index: '03.',
    question: 'What skills am I missing?',
    answer: 'Precision gap analysis builds measurable roadmaps linking learning directly to verified outcomes.',
  },
  {
    index: '04.',
    question: 'How can I prove my abilities beyond a resume?',
    answer: 'Living evidence portfolios and industry challenges transform shipped work into verified credentials.',
  },
  {
    index: '05.',
    question: 'How can I continuously grow professionally?',
    answer: 'A proactive Career Copilot and peer mentorship network evolve alongside every milestone you complete.',
  },
];

const ECOSYSTEM_LOOP = [
  { step: '01. Skills', detail: 'Capability baseline & gap detection' },
  { step: '02. Learning', detail: 'Targeted projects & challenges' },
  { step: '03. Evidence', detail: 'Verified living portfolio' },
  { step: '04. Opportunities', detail: 'Capability-matched pathways' },
  { step: '05. Employers', detail: 'Skills-first talent discovery' },
  { step: '06. Intelligence', detail: 'Outcomes refine future guidance' },
];

const PREVIEW_ROLES = [
  {
    key: 'individual',
    title: 'Individual Builder',
    person: 'Maya Lin · Applied Systems Engineer',
    summary: 'Full Career Intelligence dashboard, living evidence portfolio, roadmap, challenges, and Copilot.',
    avatar: '/src/assets/images/avatar_individual_maya_1796358601378.jpg',
  },
  {
    key: 'switcher',
    title: 'Career Switcher',
    person: 'Marcus Thorne · Ops to Climate Data',
    summary: 'Transferable capability mapping from supply chain optimization into climate grid engineering.',
    avatar: '',
  },
  {
    key: 'employer',
    title: 'Employer Workspace',
    person: 'Daniel Vance · VP Engineering, Helix',
    summary: 'Evidence-first candidate discovery, structured hiring pipelines, and sponsored skill challenges.',
    avatar: '/src/assets/images/avatar_employer_daniel_1796358600803.jpg',
  },
  {
    key: 'institution',
    title: 'University & Institution',
    person: 'Dr. Elena Rostova · Northbridge Institute',
    summary: 'Cohort employability telemetry, curriculum skill gaps, and industry readiness analytics.',
    avatar: '',
  },
  {
    key: 'admin',
    title: 'Platform Steward (Admin)',
    person: 'Governance & Verification Console',
    summary: 'Opportunity verification, user role governance, content moderation, and live AI telemetry.',
    avatar: '',
  },
];

export const LandingAndAuth: React.FC<LandingAndAuthProps> = ({ onAuthenticated }) => {
  const [authMode, setAuthMode] = useState<'preview' | 'register' | 'login'>('preview');
  const [loadingRole, setLoadingRole] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Onboarding registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('individual');
  const [regPersona, setRegPersona] = useState<PersonaType>('professional');
  const [regCurrentRole, setRegCurrentRole] = useState('');
  const [regTargetRole, setRegTargetRole] = useState('');
  const [regLocation, setRegLocation] = useState('Remote');
  const [regYears, setRegYears] = useState(2);
  const [regSkillsInput, setRegSkillsInput] = useState('TypeScript, Product Strategy, Data Analysis');
  const [regBio, setRegBio] = useState('');

  async function handleDemoPreview(roleKey: string) {
    setError(null);
    setLoadingRole(roleKey);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role: roleKey }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not enter preview workspace.');
    } finally {
      setLoadingRole(null);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const initialSkills = regSkillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          password: regPassword,
          role: regRole,
          personaType: regPersona,
          currentRole: regCurrentRole,
          targetRole: regTargetRole,
          location: regLocation,
          yearsExperience: regYears,
          initialSkills,
          bio: regBio,
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Meridian
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#vision" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#ecosystem" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Ecosystem
            </a>
            <a href="#workspace-access" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              For Employers
            </a>
            <a href="#workspace-access" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Institutions
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#workspace-access"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Enter Workspace
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-6 py-12 lg:grid-cols-12 lg:py-16">
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-xs font-medium text-blue-700">
                  Career Intelligence · Verified Work Evidence · Talent Discovery
                </p>
                <h1 className="mt-4 max-w-2xl font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl [text-wrap:balance]">
                  Prove what you can build. Discover what you can become.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                  Meridian replaces static resumes and keyword job boards with an interconnected career
                  intelligence ecosystem. Every skill connects to real projects, verified challenges,
                  matched opportunities, and skills-first employers.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <a
                    href="#workspace-access"
                    onClick={() => setAuthMode('register')}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Create Career Profile
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#workspace-access"
                    onClick={() => setAuthMode('preview')}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore Role Workspaces
                  </a>
                </div>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-6">
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">9</p>
                  <p className="mt-1 text-xs text-slate-500">Opportunity formats</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">4</p>
                  <p className="mt-1 text-xs text-slate-500">Unified role hubs</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">100%</p>
                  <p className="mt-1 text-xs text-slate-500">Evidence-first matching</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:h-full lg:min-h-[420px]">
                <img
                  src={HERO_IMAGE}
                  alt="Modern engineering and strategy studio workspace"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent p-6 text-white">
                  <p className="text-xs font-medium text-slate-200">
                    Evidence-Backed Professional Identity
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    From demonstrated architecture challenges directly to matched roles and mentorship.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Five Core Questions */}
        <section id="vision" className="mx-auto max-w-7xl px-6 py-14">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Built around five fundamental career questions
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every module in Meridian answers a specific decision point across your professional life.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
            {CORE_QUESTIONS.map((item) => (
              <div
                key={item.index}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-blue-700 tabular-nums">{item.index}</p>
                  <h3 className="mt-2 font-display text-base font-semibold text-slate-900 leading-snug">
                    {item.question}
                  </h3>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-slate-600">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Ecosystem Loop Strip */}
        <section id="ecosystem" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-12">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  One closed-loop intelligence architecture
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Every learning milestone strengthens your portfolio and continuously sharpens employer matching.
                </p>
              </div>
              <p className="text-xs font-medium text-slate-500">
                Individuals · Employers · Universities · Mentors
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {ECOSYSTEM_LOOP.map((node) => (
                <div key={node.step} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="font-display text-sm font-semibold text-slate-900">{node.step}</p>
                  <p className="mt-1 text-xs text-slate-600">{node.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Workspace Access & Onboarding */}
        <section id="workspace-access" className="mx-auto max-w-7xl px-6 py-14">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-center">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Enter the Meridian Ecosystem
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Step directly into any live role workspace or register a new profile with AI career onboarding.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('preview');
                    setError(null);
                  }}
                  className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    authMode === 'preview'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Role Previews
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError(null);
                  }}
                  className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    authMode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  New Account Onboarding
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                  }}
                  className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    authMode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {authMode === 'preview' && (
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {PREVIEW_ROLES.map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-5"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        {item.avatar ? (
                          <img
                            src={item.avatar}
                            alt={item.person}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shrink-0">
                            {item.key === 'employer' ? (
                              <Layers className="h-5 w-5" />
                            ) : item.key === 'institution' ? (
                              <Users className="h-5 w-5" />
                            ) : item.key === 'admin' ? (
                              <ShieldCheck className="h-5 w-5" />
                            ) : (
                              <Compass className="h-5 w-5" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">{item.person}</p>
                        </div>
                      </div>
                      <p className="mt-4 text-xs leading-relaxed text-slate-600">{item.summary}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDemoPreview(item.key)}
                      disabled={loadingRole !== null}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:border-blue-700 hover:text-blue-700 transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {loadingRole === item.key ? 'Entering Workspace...' : 'Open Workspace'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {authMode === 'register' && (
              <form onSubmit={handleRegister} className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Jordan Alvarez"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                  <input
                    required
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Account Workspace</label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as UserRole)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      <option value="individual">Individual</option>
                      <option value="employer">Employer / Recruiter</option>
                      <option value="institution">University / Institution</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Profile Persona</label>
                    <select
                      value={regPersona}
                      onChange={(e) => setRegPersona(e.target.value as PersonaType)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      <option value="student">Student</option>
                      <option value="graduate">Fresh Graduate</option>
                      <option value="professional">Experienced Professional</option>
                      <option value="freelancer">Freelancer</option>
                      <option value="career_switcher">Career Switcher</option>
                      <option value="employer">Employer</option>
                      <option value="institution">Institution</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Current Role or Major</label>
                  <input
                    value={regCurrentRole}
                    onChange={(e) => setRegCurrentRole(e.target.value)}
                    placeholder="e.g. Junior Backend Engineer"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Target Career Direction</label>
                  <input
                    value={regTargetRole}
                    onChange={(e) => setRegTargetRole(e.target.value)}
                    placeholder="e.g. AI Infrastructure Architect"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Core Strengths (comma-separated)</label>
                  <input
                    value={regSkillsInput}
                    onChange={(e) => setRegSkillsInput(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Location</label>
                    <input
                      value={regLocation}
                      onChange={(e) => setRegLocation(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Years Experience</label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={regYears}
                      onChange={(e) => setRegYears(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Professional Ambitions & Context</label>
                  <textarea
                    rows={3}
                    value={regBio}
                    onChange={(e) => setRegBio(e.target.value)}
                    placeholder="Describe your projects, strengths, and what problems you want to solve next."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2 flex items-center justify-between border-t border-slate-200 pt-4">
                  <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Creates your persistent relational profile and baseline skills
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {submitting ? 'Creating Workspace...' : 'Launch My Workspace'}
                  </button>
                </div>
              </form>
            )}

            {authMode === 'login' && (
              <form onSubmit={handleLogin} className="mt-6 max-w-md space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                  <input
                    required
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <input
                    required
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {submitting ? 'Signing In...' : 'Sign In to Meridian'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <span className="font-display font-semibold text-slate-900">Meridian Ecosystem</span>
          <span>Career Intelligence · Evidence Portfolios · Skills-First Talent Discovery</span>
        </div>
      </footer>
    </div>
  );
};
