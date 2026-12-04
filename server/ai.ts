import { GoogleGenAI, Type } from '@google/genai';
import { db } from './db.ts';

const MODEL = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function logAiUsage(userId: number, feature: string, latencyMs: number, status: 'success' | 'error'): void {
  try {
    db.prepare(
      'INSERT INTO ai_usage_logs (user_id, feature, model, latency_ms, status) VALUES (?, ?, ?, ?, ?)'
    ).run(userId, feature, MODEL, latencyMs, status);
  } catch (err) {
    console.error('Failed to record AI usage log:', err);
  }
}

export async function generateCareerIntelligence(
  userId: number,
  context: {
    name: string;
    personaType: string;
    currentRole: string;
    targetRole: string;
    bio: string;
    yearsExperience: number;
    skills: Array<{ name: string; category: string; proficiency: number; verified: boolean; evidenceCount: number }>;
    projects: Array<{ title: string; rolePlayed: string; impactMetric: string; skillsUsed: string[] }>;
  }
) {
  const started = Date.now();
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `Analyze this individual's real capabilities, work evidence, and career trajectory. Identify hidden talents, transferable skills across domains, realistic predicted career directions beyond their current job title, a calibrated readiness score (0-100), and concrete next actions.\n\nProfile JSON:\n${JSON.stringify(context, null, 2)}`,
      config: {
        systemInstruction:
          'You are Meridian Career Intelligence, an analytical workforce strategist. Base every claim strictly on the user profile, verified skills, and project evidence provided. Avoid generic fluff; deliver concrete, evidence-grounded insights.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            readinessScore: { type: Type.INTEGER, description: 'Career readiness 0-100 calibrated to targetRole' },
            executiveSummary: { type: Type.STRING },
            hiddenTalents: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  talent: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                  whyItMatters: { type: Type.STRING },
                },
                required: ['talent', 'evidence', 'whyItMatters'],
              },
            },
            transferableSkills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skill: { type: Type.STRING },
                  fromDomain: { type: Type.STRING },
                  toDomain: { type: Type.STRING },
                },
                required: ['skill', 'fromDomain', 'toDomain'],
              },
            },
            predictedDirections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  roleTitle: { type: Type.STRING },
                  fitPercentage: { type: Type.INTEGER },
                  timeframe: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                  missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['roleTitle', 'fitPercentage', 'timeframe', 'rationale', 'missingSkills'],
              },
            },
            actionPlan: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'readinessScore',
            'executiveSummary',
            'hiddenTalents',
            'transferableSkills',
            'predictedDirections',
            'actionPlan',
          ],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim());
    logAiUsage(userId, 'career_intelligence', Date.now() - started, 'success');
    return parsed;
  } catch (err) {
    logAiUsage(userId, 'career_intelligence', Date.now() - started, 'error');
    throw err;
  }
}

export async function generateSkillGapRoadmap(
  userId: number,
  input: {
    targetRole: string;
    currentSkills: Array<{ name: string; proficiency: number; verified: boolean }>;
    projects: Array<{ title: string; skillsUsed: string[] }>;
  }
) {
  const started = Date.now();
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `Compute the skill gaps between the user's current evidence-backed skills and the target role "${input.targetRole}". Produce 4 to 5 high-impact, practical roadmap milestones (real projects, industry challenges, targeted study, or mentorship sessions) with realistic hours and measurable outcomes.\n\nData:\n${JSON.stringify(input, null, 2)}`,
      config: {
        systemInstruction:
          'You design measurable skill-gap closure roadmaps connected to real-world work evidence rather than meaningless completion badges.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            gapSummary: { type: Type.STRING },
            missingCompetencies: { type: Type.ARRAY, items: { type: Type.STRING } },
            milestones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  skillFocus: { type: Type.STRING },
                  type: { type: Type.STRING, description: 'One of: project, challenge, study, mentorship' },
                  estimatedHours: { type: Type.INTEGER },
                  priority: { type: Type.STRING, description: 'One of: high, medium, low' },
                  outcomeLink: { type: Type.STRING, description: 'One of: portfolio, challenges, opportunities, community' },
                },
                required: ['title', 'skillFocus', 'type', 'estimatedHours', 'priority', 'outcomeLink'],
              },
            },
          },
          required: ['gapSummary', 'missingCompetencies', 'milestones'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim());
    logAiUsage(userId, 'skill_gap_roadmap', Date.now() - started, 'success');
    return parsed;
  } catch (err) {
    logAiUsage(userId, 'skill_gap_roadmap', Date.now() - started, 'error');
    throw err;
  }
}

export async function evaluateChallengeSubmission(
  userId: number,
  input: {
    challengeTitle: string;
    domain: string;
    skillsTested: string[];
    promptBrief: string;
    submissionSummary: string;
    artifactUrl: string;
  }
) {
  const started = Date.now();
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `Evaluate this candidate's real-world skill challenge submission rigorously against the prompt brief.\n\nChallenge & Submission:\n${JSON.stringify(input, null, 2)}`,
      config: {
        systemInstruction:
          'You are a principal engineering evaluator for Meridian. Provide constructive, technical rubric scoring (0-100), pinpoint architecture strengths and edge-case gaps, and determine if the submission earns a verified credential (>= 75).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rubricScore: { type: Type.INTEGER },
            verifiedBadge: { type: Type.BOOLEAN },
            feedback: { type: Type.STRING },
            verifiedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            nextRecommendation: { type: Type.STRING },
          },
          required: ['rubricScore', 'verifiedBadge', 'feedback', 'verifiedSkills', 'nextRecommendation'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim());
    logAiUsage(userId, 'challenge_evaluation', Date.now() - started, 'success');
    return parsed;
  } catch (err) {
    logAiUsage(userId, 'challenge_evaluation', Date.now() - started, 'error');
    throw err;
  }
}

export async function matchOpportunitiesWithAi(
  userId: number,
  input: {
    userProfile: {
      name: string;
      currentRole: string;
      targetRole: string;
      bio: string;
      skills: Array<{ name: string; proficiency: number; verified: boolean }>;
      projects: Array<{ title: string; impactMetric: string; skillsUsed: string[] }>;
    };
    opportunities: Array<{
      id: number;
      title: string;
      orgName: string;
      category: string;
      requiredSkills: string[];
      transferableSkills: string[];
      description: string;
    }>;
  }
) {
  const started = Date.now();
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `Score and explain the match between this candidate's demonstrated capabilities + transferable skills and each opportunity (beyond literal job title keywords).\n\nInput:\n${JSON.stringify(input, null, 2)}`,
      config: {
        systemInstruction:
          'You are Meridian Opportunity Intelligence. Evaluate capability alignment, transferable strengths, and growth potential.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  opportunityId: { type: Type.INTEGER },
                  matchScore: { type: Type.INTEGER },
                  rationale: { type: Type.STRING },
                },
                required: ['opportunityId', 'matchScore', 'rationale'],
              },
            },
          },
          required: ['matches'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim());
    logAiUsage(userId, 'opportunity_matching', Date.now() - started, 'success');
    return parsed;
  } catch (err) {
    logAiUsage(userId, 'opportunity_matching', Date.now() - started, 'error');
    throw err;
  }
}

export async function generateTailoredProfile(
  userId: number,
  input: {
    targetContext: string;
    profile: Record<string, unknown>;
    skills: unknown[];
    projects: unknown[];
  }
) {
  const started = Date.now();
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `Generate an evidence-backed tailored professional brief / resume in clean Markdown tailored to: "${input.targetContext}". Emphasize verifiable project outcomes, measured metrics, and transferable capabilities.\n\nCandidate Data:\n${JSON.stringify(input, null, 2)}`,
      config: {
        systemInstruction:
          'Generate crisp, publication-grade executive resumes and evidence briefs grounded strictly in the provided verified work.',
      },
    });
    logAiUsage(userId, 'tailored_resume', Date.now() - started, 'success');
    return { markdown: response.text ?? '' };
  } catch (err) {
    logAiUsage(userId, 'tailored_resume', Date.now() - started, 'error');
    throw err;
  }
}

export async function runCareerCopilot(
  userId: number,
  input: {
    workflow: string;
    prompt: string;
    context: Record<string, unknown>;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }
) {
  const started = Date.now();
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `User Career Context:\n${JSON.stringify(input.context, null, 2)}\n\nRecent Conversation:\n${JSON.stringify(input.history.slice(-6))}\n\nSelected Workflow: ${input.workflow}\nUser Request: ${input.prompt}`,
      config: {
        systemInstruction:
          'You are Meridian Career Copilot, a proactive career intelligence partner. You understand the user’s skills, verified projects, roadmap, and live opportunities. Never give generic platitudes. Reference their exact projects, skills, and opportunities by name, explain why opportunities fit, identify missing skill gaps, suggest concrete portfolio upgrades, and propose actionable next steps.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            guidance: { type: Type.STRING },
            detectedGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedActions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  actionType: { type: Type.STRING, description: 'One of: add_roadmap, open_opportunities, open_challenges, open_portfolio' },
                  payloadTitle: { type: Type.STRING },
                  skillFocus: { type: Type.STRING },
                },
                required: ['label', 'actionType', 'payloadTitle', 'skillFocus'],
              },
            },
          },
          required: ['headline', 'guidance', 'detectedGaps', 'recommendedActions'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim());
    logAiUsage(userId, 'career_copilot', Date.now() - started, 'success');
    return parsed;
  } catch (err) {
    logAiUsage(userId, 'career_copilot', Date.now() - started, 'error');
    throw err;
  }
}
