import React, { useState } from 'react';
import { ArrowRight, Compass, Send } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../shared/types.ts';

interface CopilotAction {
  label: string;
  actionType: string;
  payloadTitle: string;
  skillFocus: string;
}

interface CopilotMessage {
  role: 'user' | 'assistant';
  text: string;
  headline?: string;
  detectedGaps?: string[];
  recommendedActions?: CopilotAction[];
}

interface CopilotViewProps {
  user: UserProfile;
  onNavigate: (tab: string) => void;
  onRefreshDashboard: () => Promise<void>;
}

const PROACTIVE_WORKFLOWS = [
  {
    key: 'opportunity_fit_audit',
    label: 'Explain Best Opportunity Fits',
    prompt:
      'Analyze my live skills and projects against active opportunities. Explain why my top matches fit and what evidence I should emphasize.',
  },
  {
    key: 'portfolio_gap_review',
    label: 'Audit Living Portfolio Impact',
    prompt:
      'Audit my current work evidence and skills. Detect gaps holding me back from my target role and suggest one concrete portfolio project.',
  },
  {
    key: 'interview_preparation',
    label: 'Prepare Architecture Interview Brief',
    prompt:
      'Based on my active applications and target role, prepare high-signal technical talking points and likely probing questions.',
  },
  {
    key: 'career_transition_plan',
    label: 'Plan Next 90-Day Transition',
    prompt:
      'Recommend the highest-leverage skill to develop next and lay out a realistic 90-day transition workflow.',
  },
];

export const CopilotView: React.FC<CopilotViewProps> = ({
  user,
  onNavigate,
  onRefreshDashboard,
}) => {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [activeWorkflow, setActiveWorkflow] = useState('strategic_guidance');
  const [loading, setLoading] = useState(false);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sendCopilotRequest(workflow: string, promptText: string) {
    if (!promptText.trim()) return;
    setError(null);
    setActionStatus(null);
    const nextHistory = [...messages, { role: 'user' as const, text: promptText }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{
        headline: string;
        guidance: string;
        detectedGaps: string[];
        recommendedActions: CopilotAction[];
      }>('/api/ai/copilot', {
        method: 'POST',
        body: JSON.stringify({
          workflow,
          prompt: promptText,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.guidance,
          headline: res.headline,
          detectedGaps: res.detectedGaps,
          recommendedActions: res.recommendedActions,
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Career Copilot failed to respond.');
    } finally {
      setLoading(false);
    }
  }

  async function handleExecuteAction(action: CopilotAction) {
    if (action.actionType === 'add_roadmap') {
      await apiFetch('/api/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          title: action.payloadTitle || action.label,
          skillFocus: action.skillFocus || 'Core Capability',
          type: 'project',
          estimatedHours: 8,
          priority: 'high',
          outcomeLink: 'portfolio',
        }),
      });
      await onRefreshDashboard();
      setActionStatus(`Added "${action.payloadTitle || action.label}" to your Roadmap.`);
      return;
    }
    if (action.actionType === 'open_opportunities') onNavigate('opportunities');
    else if (action.actionType === 'open_challenges') onNavigate('challenges');
    else if (action.actionType === 'open_portfolio') onNavigate('portfolio');
    else onNavigate('roadmap');
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Career Copilot
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Grounded in {user.name}’s verified projects, skills, roadmap, and live Meridian opportunities.
        </p>
      </div>

      {/* Proactive Workflow Triggers */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PROACTIVE_WORKFLOWS.map((wf) => (
          <button
            key={wf.key}
            type="button"
            disabled={loading}
            onClick={() => {
              setActiveWorkflow(wf.key);
              sendCopilotRequest(wf.key, wf.prompt);
            }}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-blue-700 transition-colors disabled:opacity-60"
          >
            <span className="font-display text-xs font-semibold text-slate-900">{wf.label}</span>
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">
              Run Workflow <ArrowRight className="h-3 w-3" />
            </span>
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {actionStatus && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {actionStatus}
        </div>
      )}

      {/* Copilot Thread */}
      <div className="rounded-xl border border-slate-200 bg-white flex flex-col min-h-[420px]">
        <div className="flex-1 space-y-5 p-6 overflow-y-auto max-h-[540px]">
          {messages.length === 0 && (
            <div className="py-12 text-center">
              <Compass className="mx-auto h-8 w-8 text-blue-700" />
              <h2 className="mt-3 font-display text-base font-semibold text-slate-900">
                Select a proactive workflow above or ask a strategic career question
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Copilot inspects your live portfolio evidence and active opportunities to deliver actionable steps.
              </p>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-4 ${
                msg.role === 'user'
                  ? 'ml-auto max-w-2xl border-slate-200 bg-slate-50'
                  : 'max-w-3xl border-slate-200 bg-white'
              }`}
            >
              <p className="text-[11px] font-semibold text-slate-500">
                {msg.role === 'user' ? user.name : 'Meridian Career Copilot'}
              </p>
              {msg.headline && (
                <h3 className="mt-1 font-display text-sm font-semibold text-slate-900">
                  {msg.headline}
                </h3>
              )}
              <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {msg.text}
              </p>

              {msg.detectedGaps && msg.detectedGaps.length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-amber-800">
                  <span className="font-semibold">Detected gaps:</span> {msg.detectedGaps.join(' · ')}
                </div>
              )}

              {msg.recommendedActions && msg.recommendedActions.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {msg.recommendedActions.map((act, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleExecuteAction(act)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:border-blue-700 hover:text-blue-700 transition-colors"
                    >
                      {act.label}
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="max-w-md rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Analyzing your profile, work evidence, and active opportunities...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendCopilotRequest(activeWorkflow, input);
          }}
          className="flex items-center gap-3 border-t border-slate-200 p-4"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about opportunity fit, interview prep, missing skills, or portfolio positioning..."
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
