import React, { useEffect, useState } from 'react';
import { MessageSquare, Send, Users } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { CommunityCircle, CommunityThread, MentorshipRequest } from '../shared/types.ts';

interface MentorProfile {
  id: number;
  name: string;
  headline: string;
  location: string;
  avatarUrl: string;
  bio: string;
  yearsExperience: number;
}

export const CommunityHubView: React.FC = () => {
  const [circles, setCircles] = useState<CommunityCircle[]>([]);
  const [threads, setThreads] = useState<CommunityThread[]>([]);
  const [mentors, setMentors] = useState<MentorProfile[]>([]);
  const [mentorships, setMentorships] = useState<MentorshipRequest[]>([]);
  const [selectedCircleId, setSelectedCircleId] = useState<number | 'all'>('all');
  const [loading, setLoading] = useState(true);

  const [newCircleId, setNewCircleId] = useState<number>(1);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newType, setNewType] = useState<'collaboration' | 'peer_review' | 'mentorship_offer' | 'discussion'>(
    'collaboration'
  );
  const [newTags, setNewTags] = useState('');

  const [mentorRequestTarget, setMentorRequestTarget] = useState<number | null>(null);
  const [mentorTopic, setMentorTopic] = useState('');
  const [mentorGoal, setMentorGoal] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCommunity();
  }, []);

  async function loadCommunity() {
    setLoading(true);
    try {
      const res = await apiFetch<{
        circles: CommunityCircle[];
        threads: CommunityThread[];
        mentors: MentorProfile[];
        mentorships: MentorshipRequest[];
      }>('/api/community/overview');
      setCircles(res.circles);
      setThreads(res.threads);
      setMentors(res.mentors);
      setMentorships(res.mentorships);
      if (res.circles.length > 0) setNewCircleId(res.circles[0].id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load community hub.');
    } finally {
      setLoading(false);
    }
  }

  async function handlePostThread(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedbackMsg(null);
    try {
      await apiFetch('/api/community/threads', {
        method: 'POST',
        body: JSON.stringify({
          circleId: newCircleId,
          title: newTitle,
          body: newBody,
          threadType: newType,
          skillsTags: newTags.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      setNewTitle('');
      setNewBody('');
      setNewTags('');
      setFeedbackMsg('Thread published to community circle.');
      await loadCommunity();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to post thread.');
    }
  }

  async function handleRequestMentorship(e: React.FormEvent, mentorId: number) {
    e.preventDefault();
    setError(null);
    setFeedbackMsg(null);
    try {
      await apiFetch('/api/community/mentorships', {
        method: 'POST',
        body: JSON.stringify({ mentorId, topic: mentorTopic, goal: mentorGoal }),
      });
      setMentorRequestTarget(null);
      setMentorTopic('');
      setMentorGoal('');
      setFeedbackMsg('Mentorship request sent.');
      await loadCommunity();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Mentorship request failed.');
    }
  }

  const visibleThreads =
    selectedCircleId === 'all'
      ? threads
      : threads.filter((t) => t.circleId === selectedCircleId);

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Community, Collaboration & Mentorship
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Collaborate on open portfolio projects, exchange peer architecture reviews, and pair with seasoned mentors.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {feedbackMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {feedbackMsg}
        </div>
      )}

      {/* Circles Selector */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {circles.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCircleId(selectedCircleId === c.id ? 'all' : c.id)}
            className={`rounded-xl border p-5 text-left transition-colors ${
              selectedCircleId === c.id
                ? 'border-blue-700 bg-blue-50/50'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <p className="text-xs text-slate-500">
              {c.domain} · <span className="font-mono tabular-nums">{c.memberCount}</span> members
            </p>
            <h2 className="mt-1 font-display text-base font-semibold text-slate-900">{c.name}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{c.description}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Collaboration & Peer Threads */}
        <div className="space-y-6 lg:col-span-8">
          <form
            onSubmit={handlePostThread}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-blue-700" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Start Collaboration or Peer Review Thread
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={newCircleId}
                onChange={(e) => setNewCircleId(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {circles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={newType}
                onChange={(e) =>
                  setNewType(
                    e.target.value as 'collaboration' | 'peer_review' | 'mentorship_offer' | 'discussion'
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="collaboration">Project Collaboration</option>
                <option value="peer_review">Peer Architecture Review</option>
                <option value="discussion">Knowledge Sharing</option>
                <option value="mentorship_offer">Mentorship Offer</option>
              </select>
            </div>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Thread headline..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
            />
            <textarea
              required
              rows={2}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Share what you are building, what skills you want to pair with, or what feedback you need..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                value={newTags}
                onChange={(e) => setNewTags(e.target.value)}
                placeholder="Skills tags (comma-separated)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                Publish Thread
              </button>
            </div>
          </form>

          <div className="space-y-4">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Loading community discussions...
              </div>
            ) : (
              visibleThreads.map((t) => (
                <article key={t.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    {t.authorAvatar ? (
                      <img
                        src={t.authorAvatar}
                        alt={t.authorName}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 rounded-lg object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700">
                        {t.authorName.slice(0, 2)}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{t.authorName}</p>
                      <p className="text-[11px] text-slate-500">
                        {t.circleName} · {t.threadType.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  <h3 className="mt-3 font-display text-base font-semibold text-slate-900">{t.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{t.body}</p>
                  {t.skillsTags.length > 0 && (
                    <p className="mt-3 text-[11px] text-slate-500">
                      Capabilities: {t.skillsTags.join(' · ')}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        </div>

        {/* Mentor Directory & Active Requests */}
        <aside className="space-y-6 lg:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Verified Mentors
              </h2>
            </div>

            <div className="mt-4 divide-y divide-slate-100">
              {mentors.map((mentor) => (
                <div key={mentor.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    {mentor.avatarUrl ? (
                      <img
                        src={mentor.avatarUrl}
                        alt={mentor.name}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700 shrink-0">
                        {mentor.name.slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{mentor.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{mentor.headline}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 line-clamp-2">{mentor.bio}</p>

                  {mentorRequestTarget === mentor.id ? (
                    <form
                      onSubmit={(e) => handleRequestMentorship(e, mentor.id)}
                      className="mt-3 space-y-2"
                    >
                      <input
                        required
                        value={mentorTopic}
                        onChange={(e) => setMentorTopic(e.target.value)}
                        placeholder="Mentorship topic"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        required
                        value={mentorGoal}
                        onChange={(e) => setMentorGoal(e.target.value)}
                        placeholder="Concrete outcome goal"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setMentorRequestTarget(null)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-lg bg-blue-700 px-3 py-1 text-xs font-semibold text-white"
                        >
                          Send Request
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setMentorRequestTarget(mentor.id)}
                      className="mt-2.5 text-xs font-semibold text-blue-700 hover:underline"
                    >
                      Request Mentorship
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Your Mentorship Pairings
            </h3>
            <div className="mt-3 divide-y divide-slate-100">
              {mentorships.map((m) => (
                <div key={m.id} className="py-2.5 text-xs">
                  <p className="font-semibold text-slate-900">{m.topic}</p>
                  <p className="text-slate-500">
                    {m.mentorName} · {m.status}
                  </p>
                </div>
              ))}
              {mentorships.length === 0 && (
                <p className="py-2 text-xs text-slate-500">No mentorship requests yet.</p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
