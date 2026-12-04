/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from './lib/api.ts';
import { LandingAndAuth } from './components/LandingAndAuth.tsx';
import { WorkspaceShell } from './components/WorkspaceShell.tsx';
import { CareerIntelligenceView } from './components/CareerIntelligenceView.tsx';
import { LivingPortfolioView } from './components/LivingPortfolioView.tsx';
import { RoadmapView } from './components/RoadmapView.tsx';
import { OpportunitiesView } from './components/OpportunitiesView.tsx';
import { ChallengesView } from './components/ChallengesView.tsx';
import { CopilotView } from './components/CopilotView.tsx';
import { EmployerHubView } from './components/EmployerHubView.tsx';
import { InstitutionHubView } from './components/InstitutionHubView.tsx';
import { CommunityHubView } from './components/CommunityHubView.tsx';
import { AdminHubView } from './components/AdminHubView.tsx';
import { ProfilePrivacyView } from './components/ProfilePrivacyView.tsx';
import type {
  ApplicationRecord,
  CareerIntelligenceReport,
  ChallengeSubmission,
  NotificationItem,
  ProjectRecord,
  RoadmapItem,
  SkillRecord,
  UserProfile,
} from './shared/types.ts';

interface IndividualDashboardPayload {
  skills: SkillRecord[];
  projects: ProjectRecord[];
  roadmap: RoadmapItem[];
  applications: ApplicationRecord[];
  submissions: ChallengeSubmission[];
  latestReport: CareerIntelligenceReport | null;
  notifications: NotificationItem[];
}

function defaultTabForRole(role: UserProfile['role']): string {
  if (role === 'employer') return 'employer';
  if (role === 'institution') return 'institution';
  if (role === 'admin') return 'admin';
  return 'intelligence';
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<string>('intelligence');
  const [dashboard, setDashboard] = useState<IndividualDashboardPayload>({
    skills: [],
    projects: [],
    roadmap: [],
    applications: [],
    submissions: [],
    latestReport: null,
    notifications: [],
  });
  const [loadingDash, setLoadingDash] = useState(false);

  const refreshDashboard = useCallback(async () => {
    setLoadingDash(true);
    try {
      const data = await apiFetch<IndividualDashboardPayload>('/api/dashboard/individual');
      setDashboard(data);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      refreshDashboard();
    }
  }, [user, refreshDashboard]);

  function handleAuthenticated(loggedUser: UserProfile) {
    setUser(loggedUser);
    setActiveTab(defaultTabForRole(loggedUser.role));
  }

  async function handleSignOut() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore sign-out network errors and reset local state
    }
    setAuthToken(null);
    setUser(null);
    setDashboard({
      skills: [],
      projects: [],
      roadmap: [],
      applications: [],
      submissions: [],
      latestReport: null,
      notifications: [],
    });
  }

  async function handleMarkAllRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    await refreshDashboard();
  }

  async function handleCreateRoadmapForRole(targetRole: string) {
    await apiFetch('/api/ai/skill-gap-roadmap', {
      method: 'POST',
      body: JSON.stringify({ targetRole }),
    });
    setUser((prev) => (prev ? { ...prev, targetRole } : prev));
    await refreshDashboard();
  }

  if (!user) {
    return <LandingAndAuth onAuthenticated={handleAuthenticated} />;
  }

  return (
    <WorkspaceShell
      user={user}
      activeTab={activeTab}
      notifications={dashboard.notifications}
      onSelectTab={setActiveTab}
      onMarkAllRead={handleMarkAllRead}
      onSignOut={handleSignOut}
    >
      {loadingDash && dashboard.skills.length === 0 && activeTab === 'intelligence' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading workspace intelligence...
        </div>
      ) : null}

      {activeTab === 'intelligence' && (
        <CareerIntelligenceView
          user={user}
          skills={dashboard.skills}
          projects={dashboard.projects}
          roadmap={dashboard.roadmap}
          applications={dashboard.applications}
          report={dashboard.latestReport}
          onReportUpdated={(report, readinessScore) => {
            setDashboard((prev) => ({ ...prev, latestReport: report }));
            setUser((prev) => (prev ? { ...prev, readinessScore } : prev));
          }}
          onNavigate={setActiveTab}
          onCreateRoadmapForRole={handleCreateRoadmapForRole}
        />
      )}

      {activeTab === 'portfolio' && (
        <LivingPortfolioView
          user={user}
          skills={dashboard.skills}
          projects={dashboard.projects}
          onRefresh={refreshDashboard}
        />
      )}

      {activeTab === 'roadmap' && (
        <RoadmapView
          user={user}
          skills={dashboard.skills}
          roadmap={dashboard.roadmap}
          onRefresh={refreshDashboard}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'opportunities' && (
        <OpportunitiesView
          applications={dashboard.applications}
          onRefreshDashboard={refreshDashboard}
        />
      )}

      {activeTab === 'challenges' && (
        <ChallengesView
          submissions={dashboard.submissions}
          onRefreshDashboard={refreshDashboard}
        />
      )}

      {activeTab === 'copilot' && (
        <CopilotView
          user={user}
          onNavigate={setActiveTab}
          onRefreshDashboard={refreshDashboard}
        />
      )}

      {activeTab === 'employer' && <EmployerHubView initialSubTab="discovery" />}
      {activeTab === 'employer_pipeline' && <EmployerHubView initialSubTab="pipeline" />}
      {activeTab === 'employer_create' && <EmployerHubView initialSubTab="create" />}

      {activeTab === 'institution' && <InstitutionHubView />}
      {activeTab === 'community' && <CommunityHubView />}
      {activeTab === 'admin' && <AdminHubView />}

      {activeTab === 'profile' && (
        <ProfilePrivacyView
          user={user}
          onUserUpdated={(updated) => setUser(updated)}
        />
      )}
    </WorkspaceShell>
  );
}
