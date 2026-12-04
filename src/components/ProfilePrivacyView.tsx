import React, { useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { PersonaType, UserProfile } from '../shared/types.ts';

interface ProfilePrivacyViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}

export const ProfilePrivacyView: React.FC<ProfilePrivacyViewProps> = ({
  user,
  onUserUpdated,
}) => {
  const [name, setName] = useState(user.name);
  const [headline, setHeadline] = useState(user.headline);
  const [currentRole, setCurrentRole] = useState(user.currentRole);
  const [targetRole, setTargetRole] = useState(user.targetRole);
  const [location, setLocation] = useState(user.location);
  const [yearsExperience, setYearsExperience] = useState(user.yearsExperience);
  const [personaType, setPersonaType] = useState<PersonaType>(user.personaType);
  const [bio, setBio] = useState(user.bio);
  const [privacyPublic, setPrivacyPublic] = useState(user.privacyPublic);
  const [privacyEmployerDiscovery, setPrivacyEmployerDiscovery] = useState(
    user.privacyEmployerDiscovery
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          headline,
          currentRole,
          targetRole,
          location,
          yearsExperience,
          personaType,
          bio,
          privacyPublic,
          privacyEmployerDiscovery,
        }),
      });
      onUserUpdated(res.user);
      setSavedMsg('Profile identity and privacy consent settings saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Identity & Privacy Controls
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Control how your professional evidence, career goals, and discoverability appear across Meridian.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="inline-flex w-full items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Career Persona</label>
            <select
              value={personaType}
              onChange={(e) => setPersonaType(e.target.value as PersonaType)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="student">Student</option>
              <option value="graduate">Fresh Graduate</option>
              <option value="professional">Experienced Professional</option>
              <option value="freelancer">Freelancer</option>
              <option value="career_switcher">Career Switcher</option>
              <option value="employer">Employer</option>
              <option value="institution">Institution</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Professional Headline</label>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Current Role</label>
            <input
              value={currentRole}
              onChange={(e) => setCurrentRole(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Target Career Direction</label>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Location</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Years Experience</label>
            <input
              type="number"
              min={0}
              max={60}
              value={yearsExperience}
              onChange={(e) => setYearsExperience(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Bio & Ambitions</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-700" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Consent & Visibility Controls
            </h2>
          </div>

          <label className="flex items-start gap-3 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={privacyPublic}
              onChange={(e) => setPrivacyPublic(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>
              <span className="font-semibold text-slate-900">Public Living Portfolio</span> — Allow
              community peers and mentors to view my verified project artifacts.
            </span>
          </label>

          <label className="flex items-start gap-3 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={privacyEmployerDiscovery}
              onChange={(e) => setPrivacyEmployerDiscovery(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>
              <span className="font-semibold text-slate-900">Employer Talent Discovery</span> — Allow
              verified organizations on Meridian to discover my evidence profile by skills and potential.
            </span>
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? 'Saving Changes...' : 'Save Identity & Privacy'}
          </button>
        </div>
      </form>
    </div>
  );
};
