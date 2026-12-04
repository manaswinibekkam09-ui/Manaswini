import React, { useState } from 'react';
import {
  Award,
  Bell,
  Briefcase,
  Compass,
  FileCheck,
  GraduationCap,
  Layers,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { NotificationItem, UserProfile, UserRole } from '../shared/types.ts';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  individual: [
    { id: 'intelligence', label: 'Career Intelligence', icon: Compass },
    { id: 'portfolio', label: 'Living Portfolio', icon: FileCheck },
    { id: 'roadmap', label: 'Skill Gap Roadmap', icon: Map },
    { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
    { id: 'challenges', label: 'Skill Challenges', icon: Award },
    { id: 'copilot', label: 'Career Copilot', icon: MessageSquare },
    { id: 'community', label: 'Community & Mentors', icon: Users },
    { id: 'profile', label: 'Identity & Privacy', icon: Settings },
  ],
  employer: [
    { id: 'employer', label: 'Talent Discovery', icon: Layers },
    { id: 'employer_pipeline', label: 'Hiring Pipeline', icon: Users },
    { id: 'employer_create', label: 'Publish Role & Challenge', icon: Award },
    { id: 'community', label: 'Community & Mentors', icon: MessageSquare },
    { id: 'profile', label: 'Identity & Privacy', icon: Settings },
  ],
  institution: [
    { id: 'institution', label: 'Cohort Intelligence', icon: GraduationCap },
    { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
    { id: 'challenges', label: 'Skill Challenges', icon: Award },
    { id: 'community', label: 'Community & Mentors', icon: Users },
    { id: 'profile', label: 'Identity & Privacy', icon: Settings },
  ],
  admin: [
    { id: 'admin', label: 'Platform Governance', icon: ShieldCheck },
    { id: 'employer', label: 'Talent Directory', icon: Layers },
    { id: 'institution', label: 'Institutions', icon: GraduationCap },
    { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
    { id: 'community', label: 'Community & Mentors', icon: Users },
    { id: 'profile', label: 'Identity & Privacy', icon: Settings },
  ],
};

interface WorkspaceShellProps {
  user: UserProfile;
  activeTab: string;
  notifications: NotificationItem[];
  onSelectTab: (tab: string) => void;
  onMarkAllRead: () => Promise<void>;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  user,
  activeTab,
  notifications,
  onSelectTab,
  onMarkAllRead,
  onSignOut,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user.role] ?? NAV_BY_ROLE.individual;
  const currentItem = navItems.find((n) => n.id === activeTab) ?? navItems[0];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center border-b border-slate-200 px-6">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            Meridian
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700 shrink-0">
                {user.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
              <p className="text-[11px] text-slate-500 capitalize truncate">{user.role} workspace</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white border-r border-slate-200">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-lg font-bold text-slate-900">Meridian</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold whitespace-nowrap ${
                      active ? 'bg-blue-50 text-blue-800' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="font-medium text-slate-700 capitalize">{user.role}</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{currentItem.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((p) => !p)}
              aria-label="Notifications"
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Alerts</span>
              {unreadCount > 0 && (
                <span className="font-mono text-[11px] font-bold text-blue-700 tabular-nums">
                  ({unreadCount})
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-40 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="font-display text-xs font-semibold text-slate-900">
                    Intelligence Alerts
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await onMarkAllRead();
                      setNotifOpen(false);
                    }}
                    className="text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="mt-2 max-h-64 divide-y divide-slate-100 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(n.linkTab || 'intelligence');
                        setNotifOpen(false);
                      }}
                      className="block w-full py-2.5 text-left hover:bg-slate-50"
                    >
                      <p className={`text-xs font-semibold ${n.isRead ? 'text-slate-600' : 'text-slate-900'}`}>
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{n.body}</p>
                    </button>
                  ))}
                  {notifications.length === 0 && (
                    <p className="py-4 text-center text-xs text-slate-500">No alerts yet.</p>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Switch / Sign Out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
};
