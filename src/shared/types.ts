export type UserRole = 'individual' | 'employer' | 'institution' | 'admin';

export type PersonaType =
  | 'student'
  | 'graduate'
  | 'professional'
  | 'freelancer'
  | 'career_switcher'
  | 'employer'
  | 'institution'
  | 'admin';

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  personaType: PersonaType;
  headline: string;
  location: string;
  avatarUrl: string;
  currentRole: string;
  targetRole: string;
  bio: string;
  yearsExperience: number;
  readinessScore: number;
  privacyPublic: boolean;
  privacyEmployerDiscovery: boolean;
  createdAt: string;
}

export interface SkillRecord {
  id: number;
  userId: number;
  name: string;
  category: string;
  proficiency: number;
  evidenceCount: number;
  verified: boolean;
  source: 'self' | 'project' | 'challenge' | 'assessment';
  updatedAt: string;
}

export interface ProjectRecord {
  id: number;
  userId: number;
  title: string;
  summary: string;
  rolePlayed: string;
  impactMetric: string;
  skillsUsed: string[];
  artifactUrl: string;
  imageUrl: string;
  verifiedStatus: 'verified' | 'peer_reviewed' | 'draft';
  evidenceNotes: string;
  createdAt: string;
}

export interface RoadmapItem {
  id: number;
  userId: number;
  targetRole: string;
  title: string;
  skillFocus: string;
  type: 'project' | 'challenge' | 'study' | 'mentorship';
  estimatedHours: number;
  status: 'planned' | 'in_progress' | 'completed';
  outcomeLink: string;
  priority: 'high' | 'medium' | 'low';
  createdAt: string;
}

export type OpportunityCategory =
  | 'full_time'
  | 'internship'
  | 'freelance'
  | 'apprenticeship'
  | 'research'
  | 'hackathon'
  | 'fellowship'
  | 'mentorship'
  | 'collaboration';

export interface OpportunityRecord {
  id: number;
  creatorUserId: number;
  orgName: string;
  title: string;
  category: OpportunityCategory;
  workMode: 'remote' | 'hybrid' | 'onsite';
  stage: 'startup' | 'enterprise' | 'research_lab' | 'nonprofit';
  location: string;
  compensation: string;
  requiredSkills: string[];
  transferableSkills: string[];
  description: string;
  verified: boolean;
  status: 'active' | 'paused' | 'archived';
  createdAt: string;
  matchScore?: number;
  matchRationale?: string;
}

export interface ApplicationRecord {
  id: number;
  opportunityId: number;
  userId: number;
  status: 'saved' | 'applied' | 'reviewing' | 'assessment' | 'interview' | 'offer';
  matchScore: number;
  matchRationale: string;
  coverEvidence: string;
  createdAt: string;
  opportunityTitle?: string;
  orgName?: string;
  candidateName?: string;
  candidateHeadline?: string;
  candidateReadiness?: number;
}

export interface ChallengeRecord {
  id: number;
  creatorUserId: number;
  orgName: string;
  title: string;
  difficulty: 'foundational' | 'intermediate' | 'advanced';
  domain: string;
  skillsTested: string[];
  promptBrief: string;
  rewardOrOutcome: string;
  deadline: string;
  createdAt: string;
}

export interface ChallengeSubmission {
  id: number;
  challengeId: number;
  userId: number;
  submissionSummary: string;
  artifactUrl: string;
  aiFeedback: string;
  rubricScore: number;
  verifiedBadge: boolean;
  submittedAt: string;
  challengeTitle?: string;
  orgName?: string;
}

export interface CommunityCircle {
  id: number;
  name: string;
  domain: string;
  description: string;
  memberCount: number;
}

export interface CommunityThread {
  id: number;
  circleId: number;
  authorId: number;
  authorName: string;
  authorHeadline: string;
  authorAvatar: string;
  circleName: string;
  title: string;
  body: string;
  threadType: 'collaboration' | 'peer_review' | 'mentorship_offer' | 'discussion';
  skillsTags: string[];
  createdAt: string;
}

export interface MentorshipRequest {
  id: number;
  mentorId: number;
  menteeId: number;
  mentorName: string;
  menteeName: string;
  topic: string;
  goal: string;
  status: 'pending' | 'accepted' | 'completed';
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  title: string;
  body: string;
  linkTab: string;
  isRead: boolean;
  createdAt: string;
}

export interface CareerIntelligenceReport {
  readinessScore: number;
  executiveSummary: string;
  hiddenTalents: Array<{
    talent: string;
    evidence: string;
    whyItMatters: string;
  }>;
  transferableSkills: Array<{
    skill: string;
    fromDomain: string;
    toDomain: string;
  }>;
  predictedDirections: Array<{
    roleTitle: string;
    fitPercentage: number;
    timeframe: string;
    rationale: string;
    missingSkills: string[];
  }>;
  actionPlan: string[];
}

export interface InstitutionCohort {
  id: number;
  institutionUserId: number;
  cohortName: string;
  graduationYear: number;
  studentCount: number;
  avgReadiness: number;
  topGapSkills: string[];
  placementRate: number;
}

export interface AiUsageLog {
  id: number;
  userId: number;
  userName?: string;
  feature: string;
  model: string;
  latencyMs: number;
  status: string;
  createdAt: string;
}
