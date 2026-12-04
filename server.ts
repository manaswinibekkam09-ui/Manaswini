import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { db, hashPassword, verifyPassword } from './server/db.ts';
import {
  evaluateChallengeSubmission,
  generateCareerIntelligence,
  generateSkillGapRoadmap,
  generateTailoredProfile,
  matchOpportunitiesWithAi,
  runCareerCopilot,
} from './server/ai.ts';
import type { UserRole } from './src/shared/types.ts';

interface DbUserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: UserRole;
  persona_type: string;
  headline: string;
  location: string;
  avatar_url: string;
  current_role: string;
  target_role: string;
  bio: string;
  years_experience: number;
  readiness_score: number;
  privacy_public: number;
  privacy_employer_discovery: number;
  created_at: string;
}

interface AuthedRequest extends Request {
  authUser?: DbUserRow;
  authToken?: string;
}

function serializeUser(row: DbUserRow) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    personaType: row.persona_type,
    headline: row.headline,
    location: row.location,
    avatarUrl: row.avatar_url,
    currentRole: row.current_role,
    targetRole: row.target_role,
    bio: row.bio,
    yearsExperience: row.years_experience,
    readinessScore: row.readiness_score,
    privacyPublic: Boolean(row.privacy_public),
    privacyEmployerDiscovery: Boolean(row.privacy_employer_discovery),
    createdAt: row.created_at,
  };
}

function createSession(userId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    expiresAt
  );
  return token;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as (DbUserRow & { expires_at: string }) | undefined;

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    if (row) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    }
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }

  req.authUser = row;
  req.authToken = token;
  next();
}

function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this workspace action.' });
      return;
    }
    next();
  };
}

function safeJsonParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // --- Auth Endpoints ---
  app.post('/api/auth/register', (req, res) => {
    const {
      email,
      password,
      name,
      role = 'individual',
      personaType = 'professional',
      currentRole = '',
      targetRole = '',
      headline = '',
      location = 'Remote',
      bio = '',
      yearsExperience = 0,
      initialSkills = [],
    } = req.body ?? {};

    if (typeof email !== 'string' || !email.includes('@') || typeof password !== 'string' || password.length < 6 || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Valid name, email, and password (min 6 characters) are required.' });
      return;
    }

    const allowedRoles: UserRole[] = ['individual', 'employer', 'institution'];
    const safeRole: UserRole = allowedRoles.includes(role) ? role : 'individual';

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim().toLowerCase());
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const derivedHeadline =
      typeof headline === 'string' && headline.trim()
        ? headline.trim()
        : `${currentRole || 'Emerging Builder'} · ${targetRole || 'Career Growth'}`;

    const info = db
      .prepare(
        `INSERT INTO users (
          email, password_hash, name, role, persona_type, headline, location,
          current_role, target_role, bio, years_experience, readiness_score
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        email.trim().toLowerCase(),
        passwordHash,
        name.trim(),
        safeRole,
        String(personaType),
        derivedHeadline,
        String(location || 'Remote'),
        String(currentRole || ''),
        String(targetRole || ''),
        String(bio || ''),
        Math.max(0, Number(yearsExperience) || 0),
        62
      );

    const userId = Number(info.lastInsertRowid);

    if (Array.isArray(initialSkills)) {
      const ins = db.prepare(
        'INSERT INTO skills (user_id, name, category, proficiency, evidence_count, verified, source) VALUES (?, ?, ?, ?, 0, 0, ?)'
      );
      for (const sk of initialSkills.slice(0, 12)) {
        if (typeof sk === 'string' && sk.trim()) {
          ins.run(userId, sk.trim(), 'Core', 65, 'self');
        }
      }
    }

    db.prepare(
      'INSERT INTO notifications (user_id, title, body, link_tab) VALUES (?, ?, ?, ?)'
    ).run(
      userId,
      'Welcome to Meridian',
      'Run Career Intelligence to uncover hidden talents, transferable skills, and personalized opportunities.',
      'intelligence'
    );

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as DbUserRow;
    const token = createSession(userId);
    res.status(201).json({ token, user: serializeUser(userRow) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as unknown as DbUserRow | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSession(userRow.id);
    res.json({ token, user: serializeUser(userRow) });
  });

  app.post('/api/auth/demo-login', (req, res) => {
    const { role } = req.body ?? {};
    const roleEmails: Record<string, string> = {
      individual: 'maya@meridian.dev',
      switcher: 'marcus@meridian.dev',
      employer: 'daniel@helixlabs.ai',
      institution: 'dean@northbridge.edu',
      admin: 'admin@meridian.dev',
    };
    const targetEmail = roleEmails[String(role)];
    if (!targetEmail) {
      res.status(400).json({ error: 'Unknown workspace preview profile.' });
      return;
    }
    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ? AND is_demo = 1')
      .get(targetEmail) as unknown as DbUserRow | undefined;
    if (!userRow) {
      res.status(404).json({ error: 'Preview profile unavailable.' });
      return;
    }
    const token = createSession(userRow.id);
    res.json({ token, user: serializeUser(userRow) });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authToken) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(req.authToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: serializeUser(req.authUser!) });
  });

  // --- Profile & Privacy ---
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const {
      name,
      headline,
      location,
      currentRole,
      targetRole,
      bio,
      yearsExperience,
      personaType,
      privacyPublic,
      privacyEmployerDiscovery,
    } = req.body ?? {};

    db.prepare(
      `UPDATE users SET
        name = ?, headline = ?, location = ?, current_role = ?, target_role = ?,
        bio = ?, years_experience = ?, persona_type = ?,
        privacy_public = ?, privacy_employer_discovery = ?
       WHERE id = ?`
    ).run(
      typeof name === 'string' && name.trim() ? name.trim() : user.name,
      typeof headline === 'string' ? headline.trim() : user.headline,
      typeof location === 'string' ? location.trim() : user.location,
      typeof currentRole === 'string' ? currentRole.trim() : user.current_role,
      typeof targetRole === 'string' ? targetRole.trim() : user.target_role,
      typeof bio === 'string' ? bio.trim() : user.bio,
      yearsExperience !== undefined ? Math.max(0, Number(yearsExperience) || 0) : user.years_experience,
      typeof personaType === 'string' ? personaType : user.persona_type,
      privacyPublic !== undefined ? (privacyPublic ? 1 : 0) : user.privacy_public,
      privacyEmployerDiscovery !== undefined
        ? privacyEmployerDiscovery
          ? 1
          : 0
        : user.privacy_employer_discovery,
      user.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as DbUserRow;
    res.json({ user: serializeUser(updated) });
  });

  // --- Individual Dashboard Aggregate ---
  app.get('/api/dashboard/individual', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const skills = db
      .prepare('SELECT * FROM skills WHERE user_id = ? ORDER BY verified DESC, proficiency DESC')
      .all(userId) as Array<Record<string, unknown>>;
    const projects = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY id DESC')
      .all(userId) as Array<Record<string, unknown>>;
    const roadmap = db
      .prepare('SELECT * FROM roadmap_items WHERE user_id = ? ORDER BY id DESC')
      .all(userId) as Array<Record<string, unknown>>;
    const applications = db
      .prepare(
        `SELECT a.*, o.title AS opportunity_title, o.org_name
         FROM applications a
         JOIN opportunities o ON o.id = a.opportunity_id
         WHERE a.user_id = ?
         ORDER BY a.id DESC`
      )
      .all(userId) as Array<Record<string, unknown>>;
    const submissions = db
      .prepare(
        `SELECT cs.*, c.title AS challenge_title, c.org_name
         FROM challenge_submissions cs
         JOIN challenges c ON c.id = cs.challenge_id
         WHERE cs.user_id = ?
         ORDER BY cs.id DESC`
      )
      .all(userId) as Array<Record<string, unknown>>;
    const reportRow = db
      .prepare('SELECT report_json FROM career_reports WHERE user_id = ? ORDER BY id DESC LIMIT 1')
      .get(userId) as { report_json: string } | undefined;
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 15')
      .all(userId) as Array<Record<string, unknown>>;

    res.json({
      skills: skills.map((s) => ({
        id: s.id,
        userId: s.user_id,
        name: s.name,
        category: s.category,
        proficiency: s.proficiency,
        evidenceCount: s.evidence_count,
        verified: Boolean(s.verified),
        source: s.source,
        updatedAt: s.updated_at,
      })),
      projects: projects.map((p) => ({
        id: p.id,
        userId: p.user_id,
        title: p.title,
        summary: p.summary,
        rolePlayed: p.role_played,
        impactMetric: p.impact_metric,
        skillsUsed: safeJsonParse<string[]>(String(p.skills_used), []),
        artifactUrl: p.artifact_url,
        imageUrl: p.image_url,
        verifiedStatus: p.verified_status,
        evidenceNotes: p.evidence_notes,
        createdAt: p.created_at,
      })),
      roadmap: roadmap.map((r) => ({
        id: r.id,
        userId: r.user_id,
        targetRole: r.target_role,
        title: r.title,
        skillFocus: r.skill_focus,
        type: r.type,
        estimatedHours: r.estimated_hours,
        status: r.status,
        outcomeLink: r.outcome_link,
        priority: r.priority,
        createdAt: r.created_at,
      })),
      applications: applications.map((a) => ({
        id: a.id,
        opportunityId: a.opportunity_id,
        userId: a.user_id,
        status: a.status,
        matchScore: a.match_score,
        matchRationale: a.match_rationale,
        coverEvidence: a.cover_evidence,
        createdAt: a.created_at,
        opportunityTitle: a.opportunity_title,
        orgName: a.org_name,
      })),
      submissions: submissions.map((s) => ({
        id: s.id,
        challengeId: s.challenge_id,
        userId: s.user_id,
        submissionSummary: s.submission_summary,
        artifactUrl: s.artifact_url,
        aiFeedback: s.ai_feedback,
        rubricScore: s.rubric_score,
        verifiedBadge: Boolean(s.verified_badge),
        submittedAt: s.submitted_at,
        challengeTitle: s.challenge_title,
        orgName: s.org_name,
      })),
      latestReport: reportRow ? safeJsonParse(reportRow.report_json, null) : null,
      notifications: notifications.map((n) => ({
        id: n.id,
        userId: n.user_id,
        title: n.title,
        body: n.body,
        linkTab: n.link_tab,
        isRead: Boolean(n.is_read),
        createdAt: n.created_at,
      })),
    });
  });

  // --- Skills CRUD ---
  app.post('/api/skills', requireAuth, (req: AuthedRequest, res) => {
    const { name, category = 'Engineering', proficiency = 70 } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Skill name is required.' });
      return;
    }
    const prof = Math.min(100, Math.max(5, Number(proficiency) || 70));
    const info = db
      .prepare(
        'INSERT INTO skills (user_id, name, category, proficiency, evidence_count, verified, source) VALUES (?, ?, ?, ?, 0, 0, ?)'
      )
      .run(req.authUser!.id, name.trim(), String(category), prof, 'self');
    const created = db.prepare('SELECT * FROM skills WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json({
      id: created.id,
      userId: created.user_id,
      name: created.name,
      category: created.category,
      proficiency: created.proficiency,
      evidenceCount: created.evidence_count,
      verified: Boolean(created.verified),
      source: created.source,
      updatedAt: created.updated_at,
    });
  });

  app.delete('/api/skills/:id', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM skills WHERE id = ? AND user_id = ?').run(
      Number(req.params.id),
      req.authUser!.id
    );
    res.json({ ok: true });
  });

  // --- Projects (Living Portfolio) ---
  app.post('/api/projects', requireAuth, (req: AuthedRequest, res) => {
    const { title, summary, rolePlayed, impactMetric = '', skillsUsed = [], artifactUrl = '' } = req.body ?? {};
    if (typeof title !== 'string' || !title.trim() || typeof summary !== 'string' || !summary.trim()) {
      res.status(400).json({ error: 'Project title and summary are required.' });
      return;
    }
    const safeSkills = Array.isArray(skillsUsed)
      ? skillsUsed.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : [];
    const safeUrl =
      typeof artifactUrl === 'string' && /^https?:\/\//i.test(artifactUrl.trim())
        ? artifactUrl.trim()
        : '';

    const info = db
      .prepare(
        `INSERT INTO projects (user_id, title, summary, role_played, impact_metric, skills_used, artifact_url, verified_status, evidence_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.authUser!.id,
        title.trim(),
        summary.trim(),
        String(rolePlayed || 'Builder'),
        String(impactMetric),
        JSON.stringify(safeSkills),
        safeUrl,
        safeUrl ? 'peer_reviewed' : 'draft',
        safeUrl ? 'Artifact URL attached as verifiable work evidence.' : 'Documented portfolio project.'
      );

    // Connect project evidence back to skills table
    const updateSkillStmt = db.prepare(
      'UPDATE skills SET evidence_count = evidence_count + 1, verified = 1, source = ? WHERE user_id = ? AND lower(name) = lower(?)'
    );
    const insertSkillStmt = db.prepare(
      'INSERT INTO skills (user_id, name, category, proficiency, evidence_count, verified, source) VALUES (?, ?, ?, 75, 1, 1, ?)'
    );
    for (const skillName of safeSkills) {
      const upd = updateSkillStmt.run('project', req.authUser!.id, skillName);
      if (upd.changes === 0) {
        insertSkillStmt.run(req.authUser!.id, skillName, 'Portfolio', 'project');
      }
    }

    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json({
      id: row.id,
      userId: row.user_id,
      title: row.title,
      summary: row.summary,
      rolePlayed: row.role_played,
      impactMetric: row.impact_metric,
      skillsUsed: safeSkills,
      artifactUrl: row.artifact_url,
      imageUrl: row.image_url,
      verifiedStatus: row.verified_status,
      evidenceNotes: row.evidence_notes,
      createdAt: row.created_at,
    });
  });

  app.delete('/api/projects/:id', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(
      Number(req.params.id),
      req.authUser!.id
    );
    res.json({ ok: true });
  });

  // --- Roadmap Items ---
  app.post('/api/roadmap', requireAuth, (req: AuthedRequest, res) => {
    const {
      title,
      skillFocus = 'Core Capability',
      type = 'project',
      estimatedHours = 8,
      priority = 'medium',
      outcomeLink = 'portfolio',
      targetRole,
    } = req.body ?? {};
    if (typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Roadmap milestone title is required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO roadmap_items (user_id, target_role, title, skill_focus, type, estimated_hours, status, outcome_link, priority)
         VALUES (?, ?, ?, ?, ?, ?, 'planned', ?, ?)`
      )
      .run(
        req.authUser!.id,
        String(targetRole || req.authUser!.target_role || 'Career Growth'),
        title.trim(),
        String(skillFocus),
        String(type),
        Math.max(1, Number(estimatedHours) || 8),
        String(outcomeLink),
        String(priority)
      );
    const created = db.prepare('SELECT * FROM roadmap_items WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json({
      id: created.id,
      userId: created.user_id,
      targetRole: created.target_role,
      title: created.title,
      skillFocus: created.skill_focus,
      type: created.type,
      estimatedHours: created.estimated_hours,
      status: created.status,
      outcomeLink: created.outcome_link,
      priority: created.priority,
      createdAt: created.created_at,
    });
  });

  app.patch('/api/roadmap/:id', requireAuth, (req: AuthedRequest, res) => {
    const { status } = req.body ?? {};
    const valid = ['planned', 'in_progress', 'completed'];
    if (!valid.includes(status)) {
      res.status(400).json({ error: 'Invalid roadmap status.' });
      return;
    }
    const existing = db
      .prepare('SELECT * FROM roadmap_items WHERE id = ? AND user_id = ?')
      .get(Number(req.params.id), req.authUser!.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Milestone not found.' });
      return;
    }
    db.prepare('UPDATE roadmap_items SET status = ? WHERE id = ?').run(status, Number(existing.id));

    if (status === 'completed' && existing.status !== 'completed') {
      // Completing a roadmap milestone strengthens skill proficiency & readiness score
      db.prepare(
        'UPDATE skills SET proficiency = MIN(100, proficiency + 6), evidence_count = evidence_count + 1 WHERE user_id = ? AND lower(name) = lower(?)'
      ).run(req.authUser!.id, String(existing.skill_focus));
      db.prepare('UPDATE users SET readiness_score = MIN(100, readiness_score + 2) WHERE id = ?').run(
        req.authUser!.id
      );
    }

    res.json({ ok: true, status });
  });

  app.delete('/api/roadmap/:id', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM roadmap_items WHERE id = ? AND user_id = ?').run(
      Number(req.params.id),
      req.authUser!.id
    );
    res.json({ ok: true });
  });

  // --- Opportunities ---
  app.get('/api/opportunities', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare("SELECT * FROM opportunities WHERE status = 'active' ORDER BY id DESC")
      .all() as Array<Record<string, unknown>>;

    const userSkills = db
      .prepare('SELECT name, proficiency, verified FROM skills WHERE user_id = ?')
      .all(req.authUser!.id) as Array<{ name: string; proficiency: number; verified: number }>;

    const userSkillNames = userSkills.map((s) => s.name.toLowerCase());

    const enriched = rows.map((o) => {
      const reqSkills = safeJsonParse<string[]>(String(o.required_skills), []);
      const transSkills = safeJsonParse<string[]>(String(o.transferable_skills), []);

      // Baseline capability overlap score (can be deepened via /api/ai/opportunity-match)
      let hits = 0;
      for (const rs of reqSkills) {
        if (userSkillNames.some((us) => us.includes(rs.toLowerCase()) || rs.toLowerCase().includes(us))) {
          hits += 1;
        }
      }
      let transHits = 0;
      for (const ts of transSkills) {
        if (userSkillNames.some((us) => us.includes(ts.toLowerCase()) || ts.toLowerCase().includes(us))) {
          transHits += 1;
        }
      }
      const baseRatio = reqSkills.length > 0 ? hits / reqSkills.length : 0.5;
      const computedScore = Math.min(97, Math.round(54 + baseRatio * 34 + Math.min(2, transHits) * 5));

      return {
        id: o.id,
        creatorUserId: o.creator_user_id,
        orgName: o.org_name,
        title: o.title,
        category: o.category,
        workMode: o.work_mode,
        stage: o.stage,
        location: o.location,
        compensation: o.compensation,
        requiredSkills: reqSkills,
        transferableSkills: transSkills,
        description: o.description,
        verified: Boolean(o.verified),
        status: o.status,
        createdAt: o.created_at,
        matchScore: computedScore,
      };
    });

    res.json({ opportunities: enriched });
  });

  app.post('/api/opportunities', requireAuth, requireRole(['employer', 'institution', 'admin']), (req: AuthedRequest, res) => {
    const {
      orgName,
      title,
      category = 'full_time',
      workMode = 'remote',
      stage = 'startup',
      location = 'Remote',
      compensation = '',
      requiredSkills = [],
      transferableSkills = [],
      description,
    } = req.body ?? {};

    if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim()) {
      res.status(400).json({ error: 'Opportunity title and description are required.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO opportunities (
          creator_user_id, org_name, title, category, work_mode, stage, location,
          compensation, required_skills, transferable_skills, description, verified, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'active')`
      )
      .run(
        req.authUser!.id,
        String(orgName || req.authUser!.name),
        title.trim(),
        String(category),
        String(workMode),
        String(stage),
        String(location),
        String(compensation),
        JSON.stringify(Array.isArray(requiredSkills) ? requiredSkills : []),
        JSON.stringify(Array.isArray(transferableSkills) ? transferableSkills : []),
        description.trim()
      );

    const created = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json({
      id: created.id,
      creatorUserId: created.creator_user_id,
      orgName: created.org_name,
      title: created.title,
      category: created.category,
      workMode: created.work_mode,
      stage: created.stage,
      location: created.location,
      compensation: created.compensation,
      requiredSkills: safeJsonParse(String(created.required_skills), []),
      transferableSkills: safeJsonParse(String(created.transferable_skills), []),
      description: created.description,
      verified: Boolean(created.verified),
      status: created.status,
      createdAt: created.created_at,
    });
  });

  app.post('/api/opportunities/:id/apply', requireAuth, (req: AuthedRequest, res) => {
    const oppId = Number(req.params.id);
    const { status = 'applied', matchScore = 80, matchRationale = '', coverEvidence = '' } = req.body ?? {};

    const opp = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(oppId) as Record<string, unknown> | undefined;
    if (!opp) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM applications WHERE opportunity_id = ? AND user_id = ?')
      .get(oppId, req.authUser!.id) as { id: number } | undefined;

    if (existing) {
      db.prepare(
        'UPDATE applications SET status = ?, cover_evidence = ?, match_score = ?, match_rationale = ? WHERE id = ?'
      ).run(String(status), String(coverEvidence), Number(matchScore) || 80, String(matchRationale), existing.id);
      res.json({ ok: true, id: existing.id, status });
      return;
    }

    const info = db
      .prepare(
        'INSERT INTO applications (opportunity_id, user_id, status, match_score, match_rationale, cover_evidence) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        oppId,
        req.authUser!.id,
        String(status),
        Number(matchScore) || 80,
        String(matchRationale),
        String(coverEvidence)
      );

    if (status === 'applied') {
      db.prepare('INSERT INTO notifications (user_id, title, body, link_tab) VALUES (?, ?, ?, ?)').run(
        Number(opp.creator_user_id),
        `New Evidence-Backed Candidate: ${req.authUser!.name}`,
        `${req.authUser!.name} applied to ${opp.title} with ${matchScore}% capability alignment.`,
        'employer'
      );
    }

    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), status });
  });

  // --- Challenges & AI Rubric Evaluation ---
  app.get('/api/challenges', requireAuth, (_req: AuthedRequest, res) => {
    const rows = db.prepare('SELECT * FROM challenges ORDER BY id DESC').all() as Array<Record<string, unknown>>;
    res.json({
      challenges: rows.map((c) => ({
        id: c.id,
        creatorUserId: c.creator_user_id,
        orgName: c.org_name,
        title: c.title,
        difficulty: c.difficulty,
        domain: c.domain,
        skillsTested: safeJsonParse<string[]>(String(c.skills_tested), []),
        promptBrief: c.prompt_brief,
        rewardOrOutcome: c.reward_or_outcome,
        deadline: c.deadline,
        createdAt: c.created_at,
      })),
    });
  });

  app.post('/api/challenges', requireAuth, requireRole(['employer', 'institution', 'admin']), (req: AuthedRequest, res) => {
    const {
      orgName,
      title,
      difficulty = 'intermediate',
      domain = 'Systems Engineering',
      skillsTested = [],
      promptBrief,
      rewardOrOutcome = 'Verified Skill Credential',
      deadline = '2027-02-15',
    } = req.body ?? {};
    if (typeof title !== 'string' || !title.trim() || typeof promptBrief !== 'string' || !promptBrief.trim()) {
      res.status(400).json({ error: 'Challenge title and prompt brief are required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO challenges (creator_user_id, org_name, title, difficulty, domain, skills_tested, prompt_brief, reward_or_outcome, deadline)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.authUser!.id,
        String(orgName || req.authUser!.name),
        title.trim(),
        String(difficulty),
        String(domain),
        JSON.stringify(Array.isArray(skillsTested) ? skillsTested : []),
        promptBrief.trim(),
        String(rewardOrOutcome),
        String(deadline)
      );
    const created = db.prepare('SELECT * FROM challenges WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json({
      id: created.id,
      creatorUserId: created.creator_user_id,
      orgName: created.org_name,
      title: created.title,
      difficulty: created.difficulty,
      domain: created.domain,
      skillsTested: safeJsonParse(String(created.skills_tested), []),
      promptBrief: created.prompt_brief,
      rewardOrOutcome: created.reward_or_outcome,
      deadline: created.deadline,
      createdAt: created.created_at,
    });
  });

  app.post('/api/challenges/:id/submit', requireAuth, async (req: AuthedRequest, res) => {
    const challengeId = Number(req.params.id);
    const { submissionSummary, artifactUrl = '' } = req.body ?? {};
    if (typeof submissionSummary !== 'string' || submissionSummary.trim().length < 20) {
      res.status(400).json({ error: 'Please provide a substantive technical solution summary (at least 20 characters).' });
      return;
    }
    const challenge = db.prepare('SELECT * FROM challenges WHERE id = ?').get(challengeId) as Record<string, unknown> | undefined;
    if (!challenge) {
      res.status(404).json({ error: 'Challenge not found.' });
      return;
    }

    const skillsTested = safeJsonParse<string[]>(String(challenge.skills_tested), []);
    const safeUrl =
      typeof artifactUrl === 'string' && /^https?:\/\//i.test(artifactUrl.trim())
        ? artifactUrl.trim()
        : '';

    try {
      const evalResult = await evaluateChallengeSubmission(req.authUser!.id, {
        challengeTitle: String(challenge.title),
        domain: String(challenge.domain),
        skillsTested,
        promptBrief: String(challenge.prompt_brief),
        submissionSummary: submissionSummary.trim(),
        artifactUrl: safeUrl,
      });

      const score = Math.min(100, Math.max(0, Number(evalResult.rubricScore) || 70));
      const verified = evalResult.verifiedBadge ? 1 : 0;

      const info = db
        .prepare(
          `INSERT INTO challenge_submissions (challenge_id, user_id, submission_summary, artifact_url, ai_feedback, rubric_score, verified_badge)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          challengeId,
          req.authUser!.id,
          submissionSummary.trim(),
          safeUrl,
          String(evalResult.feedback || ''),
          score,
          verified
        );

      if (verified) {
        for (const skillName of skillsTested) {
          const upd = db
            .prepare(
              "UPDATE skills SET verified = 1, evidence_count = evidence_count + 1, proficiency = MAX(proficiency, ?), source = 'challenge' WHERE user_id = ? AND lower(name) = lower(?)"
            )
            .run(score, req.authUser!.id, skillName);
          if (upd.changes === 0) {
            db.prepare(
              "INSERT INTO skills (user_id, name, category, proficiency, evidence_count, verified, source) VALUES (?, ?, ?, ?, 1, 1, 'challenge')"
            ).run(req.authUser!.id, skillName, String(challenge.domain), score);
          }
        }
        db.prepare('UPDATE users SET readiness_score = MIN(100, readiness_score + 4) WHERE id = ?').run(
          req.authUser!.id
        );
      }

      res.status(201).json({
        submission: {
          id: Number(info.lastInsertRowid),
          challengeId,
          userId: req.authUser!.id,
          submissionSummary: submissionSummary.trim(),
          artifactUrl: safeUrl,
          aiFeedback: evalResult.feedback,
          rubricScore: score,
          verifiedBadge: Boolean(verified),
          challengeTitle: challenge.title,
          orgName: challenge.org_name,
        },
        nextRecommendation: evalResult.nextRecommendation,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Challenge evaluation failed.';
      res.status(502).json({ error: message });
    }
  });

  // --- Employer Workspace ---
  app.get('/api/employer/overview', requireAuth, requireRole(['employer', 'admin']), (req: AuthedRequest, res) => {
    const employerId = req.authUser!.id;
    const isAdmin = req.authUser!.role === 'admin';

    const opportunities = (
      isAdmin
        ? db.prepare('SELECT * FROM opportunities ORDER BY id DESC').all()
        : db.prepare('SELECT * FROM opportunities WHERE creator_user_id = ? ORDER BY id DESC').all(employerId)
    ) as Array<Record<string, unknown>>;

    const pipeline = (
      isAdmin
        ? db
            .prepare(
              `SELECT a.*, o.title AS opportunity_title, o.org_name, u.name AS candidate_name, u.headline AS candidate_headline, u.readiness_score AS candidate_readiness
               FROM applications a
               JOIN opportunities o ON o.id = a.opportunity_id
               JOIN users u ON u.id = a.user_id
               ORDER BY a.match_score DESC`
            )
            .all()
        : db
            .prepare(
              `SELECT a.*, o.title AS opportunity_title, o.org_name, u.name AS candidate_name, u.headline AS candidate_headline, u.readiness_score AS candidate_readiness
               FROM applications a
               JOIN opportunities o ON o.id = a.opportunity_id
               JOIN users u ON u.id = a.user_id
               WHERE o.creator_user_id = ?
               ORDER BY a.match_score DESC`
            )
            .all(employerId)
    ) as Array<Record<string, unknown>>;

    const candidatesRaw = db
      .prepare(
        "SELECT id, name, persona_type, headline, location, avatar_url, current_role, target_role, years_experience, readiness_score FROM users WHERE role = 'individual' AND privacy_employer_discovery = 1 ORDER BY readiness_score DESC"
      )
      .all() as Array<Record<string, unknown>>;

    const candidates = candidatesRaw.map((c) => {
      const cSkills = db
        .prepare('SELECT name, category, proficiency, verified FROM skills WHERE user_id = ? ORDER BY verified DESC, proficiency DESC')
        .all(c.id as number) as Array<Record<string, unknown>>;
      const cProjects = db
        .prepare('SELECT id, title, impact_metric, verified_status FROM projects WHERE user_id = ?')
        .all(c.id as number) as Array<Record<string, unknown>>;
      const cSubs = db
        .prepare('SELECT COUNT(*) AS count FROM challenge_submissions WHERE user_id = ? AND verified_badge = 1')
        .get(c.id as number) as { count: number };

      return {
        id: c.id,
        name: c.name,
        personaType: c.persona_type,
        headline: c.headline,
        location: c.location,
        avatarUrl: c.avatar_url,
        currentRole: c.current_role,
        targetRole: c.target_role,
        yearsExperience: c.years_experience,
        readinessScore: c.readiness_score,
        verifiedChallengeCount: cSubs.count,
        skills: cSkills.map((s) => ({
          name: s.name,
          category: s.category,
          proficiency: s.proficiency,
          verified: Boolean(s.verified),
        })),
        projects: cProjects.map((p) => ({
          id: p.id,
          title: p.title,
          impactMetric: p.impact_metric,
          verifiedStatus: p.verified_status,
        })),
      };
    });

    res.json({
      opportunities: opportunities.map((o) => ({
        id: o.id,
        orgName: o.org_name,
        title: o.title,
        category: o.category,
        workMode: o.work_mode,
        requiredSkills: safeJsonParse(String(o.required_skills), []),
        status: o.status,
      })),
      pipeline: pipeline.map((a) => ({
        id: a.id,
        opportunityId: a.opportunity_id,
        userId: a.user_id,
        status: a.status,
        matchScore: a.match_score,
        matchRationale: a.match_rationale,
        coverEvidence: a.cover_evidence,
        createdAt: a.created_at,
        opportunityTitle: a.opportunity_title,
        orgName: a.org_name,
        candidateName: a.candidate_name,
        candidateHeadline: a.candidate_headline,
        candidateReadiness: a.candidate_readiness,
      })),
      candidates,
    });
  });

  app.patch('/api/employer/applications/:id', requireAuth, requireRole(['employer', 'admin']), (req: AuthedRequest, res) => {
    const { status } = req.body ?? {};
    const valid = ['saved', 'applied', 'reviewing', 'assessment', 'interview', 'offer'];
    if (!valid.includes(status)) {
      res.status(400).json({ error: 'Invalid pipeline stage.' });
      return;
    }
    const appRow = db
      .prepare(
        `SELECT a.*, o.title AS opp_title, o.org_name, o.creator_user_id
         FROM applications a
         JOIN opportunities o ON o.id = a.opportunity_id
         WHERE a.id = ?`
      )
      .get(Number(req.params.id)) as Record<string, unknown> | undefined;

    if (!appRow) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (req.authUser!.role !== 'admin' && appRow.creator_user_id !== req.authUser!.id) {
      res.status(403).json({ error: 'Not authorized to manage this hiring pipeline.' });
      return;
    }

    db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(status, Number(appRow.id));
    db.prepare('INSERT INTO notifications (user_id, title, body, link_tab) VALUES (?, ?, ?, ?)').run(
      Number(appRow.user_id),
      `Application Stage Updated: ${appRow.opp_title}`,
      `${appRow.org_name} moved your evidence profile to "${status}".`,
      'opportunities'
    );
    res.json({ ok: true, status });
  });

  // --- Institution Workspace ---
  app.get('/api/institution/overview', requireAuth, requireRole(['institution', 'admin']), (req: AuthedRequest, res) => {
    const cohorts = (
      req.authUser!.role === 'admin'
        ? db.prepare('SELECT * FROM institution_cohorts ORDER BY graduation_year ASC').all()
        : db.prepare('SELECT * FROM institution_cohorts WHERE institution_user_id = ? ORDER BY graduation_year ASC').all(req.authUser!.id)
    ) as Array<Record<string, unknown>>;

    const studentSample = db
      .prepare(
        "SELECT id, name, persona_type, headline, target_role, readiness_score FROM users WHERE role = 'individual' AND persona_type IN ('student', 'graduate', 'professional') ORDER BY readiness_score DESC LIMIT 10"
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      cohorts: cohorts.map((c) => ({
        id: c.id,
        institutionUserId: c.institution_user_id,
        cohortName: c.cohort_name,
        graduationYear: c.graduation_year,
        studentCount: c.student_count,
        avgReadiness: c.avg_readiness,
        topGapSkills: safeJsonParse<string[]>(String(c.top_gap_skills), []),
        placementRate: c.placement_rate,
      })),
      students: studentSample.map((s) => ({
        id: s.id,
        name: s.name,
        personaType: s.persona_type,
        headline: s.headline,
        targetRole: s.target_role,
        readinessScore: s.readiness_score,
      })),
    });
  });

  app.post('/api/institution/cohorts', requireAuth, requireRole(['institution', 'admin']), (req: AuthedRequest, res) => {
    const { cohortName, graduationYear = 2027, studentCount = 50, avgReadiness = 72, topGapSkills = [], placementRate = 75 } = req.body ?? {};
    if (typeof cohortName !== 'string' || !cohortName.trim()) {
      res.status(400).json({ error: 'Cohort name is required.' });
      return;
    }
    const info = db
      .prepare(
        'INSERT INTO institution_cohorts (institution_user_id, cohort_name, graduation_year, student_count, avg_readiness, top_gap_skills, placement_rate) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        req.authUser!.id,
        cohortName.trim(),
        Number(graduationYear) || 2027,
        Number(studentCount) || 50,
        Math.min(100, Math.max(0, Number(avgReadiness) || 72)),
        JSON.stringify(Array.isArray(topGapSkills) ? topGapSkills : []),
        Math.min(100, Math.max(0, Number(placementRate) || 75))
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // --- Community & Mentorship ---
  app.get('/api/community/overview', requireAuth, (req: AuthedRequest, res) => {
    const circles = db.prepare('SELECT * FROM community_circles ORDER BY member_count DESC').all() as Array<Record<string, unknown>>;
    const threads = db
      .prepare(
        `SELECT t.*, u.name AS author_name, u.headline AS author_headline, u.avatar_url AS author_avatar, c.name AS circle_name
         FROM community_threads t
         JOIN users u ON u.id = t.author_id
         JOIN community_circles c ON c.id = t.circle_id
         ORDER BY t.id DESC`
      )
      .all() as Array<Record<string, unknown>>;
    const mentors = db
      .prepare(
        "SELECT id, name, headline, location, avatar_url, bio, years_experience FROM users WHERE years_experience >= 7 AND privacy_public = 1 ORDER BY years_experience DESC LIMIT 8"
      )
      .all() as Array<Record<string, unknown>>;
    const mentorships = db
      .prepare(
        `SELECT m.*, m_user.name AS mentor_name, s_user.name AS mentee_name
         FROM mentorship_requests m
         JOIN users m_user ON m_user.id = m.mentor_id
         JOIN users s_user ON s_user.id = m.mentee_id
         WHERE m.mentor_id = ? OR m.mentee_id = ?
         ORDER BY m.id DESC`
      )
      .all(req.authUser!.id, req.authUser!.id) as Array<Record<string, unknown>>;

    res.json({
      circles: circles.map((c) => ({
        id: c.id,
        name: c.name,
        domain: c.domain,
        description: c.description,
        memberCount: c.member_count,
      })),
      threads: threads.map((t) => ({
        id: t.id,
        circleId: t.circle_id,
        authorId: t.author_id,
        authorName: t.author_name,
        authorHeadline: t.author_headline,
        authorAvatar: t.author_avatar,
        circleName: t.circle_name,
        title: t.title,
        body: t.body,
        threadType: t.thread_type,
        skillsTags: safeJsonParse<string[]>(String(t.skills_tags), []),
        createdAt: t.created_at,
      })),
      mentors: mentors.map((m) => ({
        id: m.id,
        name: m.name,
        headline: m.headline,
        location: m.location,
        avatarUrl: m.avatar_url,
        bio: m.bio,
        yearsExperience: m.years_experience,
      })),
      mentorships: mentorships.map((m) => ({
        id: m.id,
        mentorId: m.mentor_id,
        menteeId: m.mentee_id,
        mentorName: m.mentor_name,
        menteeName: m.mentee_name,
        topic: m.topic,
        goal: m.goal,
        status: m.status,
        createdAt: m.created_at,
      })),
    });
  });

  app.post('/api/community/threads', requireAuth, (req: AuthedRequest, res) => {
    const { circleId, title, body, threadType = 'discussion', skillsTags = [] } = req.body ?? {};
    if (!circleId || typeof title !== 'string' || !title.trim() || typeof body !== 'string' || !body.trim()) {
      res.status(400).json({ error: 'Circle, title, and message body are required.' });
      return;
    }
    const info = db
      .prepare('INSERT INTO community_threads (circle_id, author_id, title, body, thread_type, skills_tags) VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        Number(circleId),
        req.authUser!.id,
        title.trim(),
        body.trim(),
        String(threadType),
        JSON.stringify(Array.isArray(skillsTags) ? skillsTags : [])
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  app.post('/api/community/mentorships', requireAuth, (req: AuthedRequest, res) => {
    const { mentorId, topic, goal } = req.body ?? {};
    if (!mentorId || typeof topic !== 'string' || !topic.trim() || typeof goal !== 'string' || !goal.trim()) {
      res.status(400).json({ error: 'Mentor, topic, and mentorship goal are required.' });
      return;
    }
    const info = db
      .prepare('INSERT INTO mentorship_requests (mentor_id, mentee_id, topic, goal, status) VALUES (?, ?, ?, ?, ?)')
      .run(Number(mentorId), req.authUser!.id, topic.trim(), goal.trim(), 'pending');
    db.prepare('INSERT INTO notifications (user_id, title, body, link_tab) VALUES (?, ?, ?, ?)').run(
      Number(mentorId),
      `Mentorship Request from ${req.authUser!.name}`,
      `Topic: ${topic.trim()}`,
      'community'
    );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // --- Admin Governance ---
  app.get('/api/admin/overview', requireAuth, requireRole(['admin']), (_req: AuthedRequest, res) => {
    const users = db
      .prepare('SELECT id, email, name, role, persona_type, headline, readiness_score, created_at FROM users ORDER BY id DESC')
      .all() as Array<Record<string, unknown>>;
    const opportunities = db
      .prepare('SELECT id, org_name, title, category, verified, status, created_at FROM opportunities ORDER BY id DESC')
      .all() as Array<Record<string, unknown>>;
    const aiLogs = db
      .prepare(
        `SELECT l.*, u.name AS user_name
         FROM ai_usage_logs l
         JOIN users u ON u.id = l.user_id
         ORDER BY l.id DESC LIMIT 30`
      )
      .all() as Array<Record<string, unknown>>;

    const counts = {
      totalUsers: users.length,
      totalProjects: (db.prepare('SELECT COUNT(*) AS c FROM projects').get() as { c: number }).c,
      totalOpportunities: opportunities.length,
      totalSubmissions: (db.prepare('SELECT COUNT(*) AS c FROM challenge_submissions').get() as { c: number }).c,
    };

    res.json({
      counts,
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        personaType: u.persona_type,
        headline: u.headline,
        readinessScore: u.readiness_score,
        createdAt: u.created_at,
      })),
      opportunities: opportunities.map((o) => ({
        id: o.id,
        orgName: o.org_name,
        title: o.title,
        category: o.category,
        verified: Boolean(o.verified),
        status: o.status,
        createdAt: o.created_at,
      })),
      aiLogs: aiLogs.map((l) => ({
        id: l.id,
        userId: l.user_id,
        userName: l.user_name,
        feature: l.feature,
        model: l.model,
        latencyMs: l.latency_ms,
        status: l.status,
        createdAt: l.created_at,
      })),
    });
  });

  app.patch('/api/admin/opportunities/:id/verify', requireAuth, requireRole(['admin']), (req: AuthedRequest, res) => {
    const { verified, status } = req.body ?? {};
    db.prepare('UPDATE opportunities SET verified = ?, status = ? WHERE id = ?').run(
      verified ? 1 : 0,
      status === 'archived' ? 'archived' : 'active',
      Number(req.params.id)
    );
    res.json({ ok: true });
  });

  app.delete('/api/admin/threads/:id', requireAuth, requireRole(['admin']), (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM community_threads WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.authUser!.id);
    res.json({ ok: true });
  });

  // --- Gemini AI Intelligence Routes ---
  app.post('/api/ai/career-intelligence', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const skills = db
      .prepare('SELECT name, category, proficiency, verified, evidence_count FROM skills WHERE user_id = ?')
      .all(user.id) as Array<{ name: string; category: string; proficiency: number; verified: number; evidence_count: number }>;
    const projects = db
      .prepare('SELECT title, role_played, impact_metric, skills_used FROM projects WHERE user_id = ?')
      .all(user.id) as Array<{ title: string; role_played: string; impact_metric: string; skills_used: string }>;

    try {
      const report = await generateCareerIntelligence(user.id, {
        name: user.name,
        personaType: user.persona_type,
        currentRole: user.current_role,
        targetRole: user.target_role,
        bio: user.bio,
        yearsExperience: user.years_experience,
        skills: skills.map((s) => ({
          name: s.name,
          category: s.category,
          proficiency: s.proficiency,
          verified: Boolean(s.verified),
          evidenceCount: s.evidence_count,
        })),
        projects: projects.map((p) => ({
          title: p.title,
          rolePlayed: p.role_played,
          impactMetric: p.impact_metric,
          skillsUsed: safeJsonParse<string[]>(p.skills_used, []),
        })),
      });

      const calibrated = Math.min(100, Math.max(0, Number(report.readinessScore) || user.readiness_score));
      db.prepare('UPDATE users SET readiness_score = ? WHERE id = ?').run(calibrated, user.id);
      db.prepare('INSERT INTO career_reports (user_id, report_json) VALUES (?, ?)').run(
        user.id,
        JSON.stringify(report)
      );

      res.json({ report, readinessScore: calibrated });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Career intelligence generation failed.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/skill-gap-roadmap', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetRole =
      typeof req.body?.targetRole === 'string' && req.body.targetRole.trim()
        ? req.body.targetRole.trim()
        : user.target_role || 'Senior Systems Builder';

    const skills = db
      .prepare('SELECT name, proficiency, verified FROM skills WHERE user_id = ?')
      .all(user.id) as Array<{ name: string; proficiency: number; verified: number }>;
    const projects = db
      .prepare('SELECT title, skills_used FROM projects WHERE user_id = ?')
      .all(user.id) as Array<{ title: string; skills_used: string }>;

    try {
      const result = await generateSkillGapRoadmap(user.id, {
        targetRole,
        currentSkills: skills.map((s) => ({
          name: s.name,
          proficiency: s.proficiency,
          verified: Boolean(s.verified),
        })),
        projects: projects.map((p) => ({
          title: p.title,
          skillsUsed: safeJsonParse<string[]>(p.skills_used, []),
        })),
      });

      const insertStmt = db.prepare(
        `INSERT INTO roadmap_items (user_id, target_role, title, skill_focus, type, estimated_hours, status, outcome_link, priority)
         VALUES (?, ?, ?, ?, ?, ?, 'planned', ?, ?)`
      );
      const inserted: Array<Record<string, unknown>> = [];
      for (const m of result.milestones ?? []) {
        const info = insertStmt.run(
          user.id,
          targetRole,
          String(m.title),
          String(m.skillFocus),
          ['project', 'challenge', 'study', 'mentorship'].includes(m.type) ? m.type : 'project',
          Math.max(1, Number(m.estimatedHours) || 8),
          String(m.outcomeLink || 'portfolio'),
          ['high', 'medium', 'low'].includes(m.priority) ? m.priority : 'medium'
        );
        inserted.push({
          id: Number(info.lastInsertRowid),
          userId: user.id,
          targetRole,
          title: m.title,
          skillFocus: m.skillFocus,
          type: m.type,
          estimatedHours: m.estimatedHours,
          status: 'planned',
          outcomeLink: m.outcomeLink,
          priority: m.priority,
        });
      }

      db.prepare('UPDATE users SET target_role = ? WHERE id = ?').run(targetRole, user.id);

      res.json({
        gapSummary: result.gapSummary,
        missingCompetencies: result.missingCompetencies,
        milestones: inserted,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Roadmap generation failed.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/opportunity-match', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const skills = db
      .prepare('SELECT name, proficiency, verified FROM skills WHERE user_id = ?')
      .all(user.id) as Array<{ name: string; proficiency: number; verified: number }>;
    const projects = db
      .prepare('SELECT title, impact_metric, skills_used FROM projects WHERE user_id = ?')
      .all(user.id) as Array<{ title: string; impact_metric: string; skills_used: string }>;
    const opps = db
      .prepare("SELECT id, title, org_name, category, required_skills, transferable_skills, description FROM opportunities WHERE status = 'active' LIMIT 12")
      .all() as Array<Record<string, unknown>>;

    try {
      const result = await matchOpportunitiesWithAi(user.id, {
        userProfile: {
          name: user.name,
          currentRole: user.current_role,
          targetRole: user.target_role,
          bio: user.bio,
          skills: skills.map((s) => ({
            name: s.name,
            proficiency: s.proficiency,
            verified: Boolean(s.verified),
          })),
          projects: projects.map((p) => ({
            title: p.title,
            impactMetric: p.impact_metric,
            skillsUsed: safeJsonParse<string[]>(p.skills_used, []),
          })),
        },
        opportunities: opps.map((o) => ({
          id: Number(o.id),
          title: String(o.title),
          orgName: String(o.org_name),
          category: String(o.category),
          requiredSkills: safeJsonParse<string[]>(String(o.required_skills), []),
          transferableSkills: safeJsonParse<string[]>(String(o.transferable_skills), []),
          description: String(o.description),
        })),
      });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Opportunity matching failed.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/tailor-resume', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetContext =
      typeof req.body?.targetContext === 'string' && req.body.targetContext.trim()
        ? req.body.targetContext.trim()
        : user.target_role || 'Leadership & Systems Engineering';

    const skills = db.prepare('SELECT * FROM skills WHERE user_id = ?').all(user.id);
    const projects = db.prepare('SELECT * FROM projects WHERE user_id = ?').all(user.id);

    try {
      const result = await generateTailoredProfile(user.id, {
        targetContext,
        profile: serializeUser(user),
        skills,
        projects,
      });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Tailored profile generation failed.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/copilot', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { workflow = 'strategic_guidance', prompt, history = [] } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Please enter a prompt or select a Copilot workflow.' });
      return;
    }

    const skills = db.prepare('SELECT name, proficiency, verified FROM skills WHERE user_id = ?').all(user.id);
    const projects = db.prepare('SELECT title, impact_metric, verified_status FROM projects WHERE user_id = ?').all(user.id);
    const roadmap = db.prepare('SELECT title, skill_focus, status FROM roadmap_items WHERE user_id = ?').all(user.id);
    const opportunities = db
      .prepare("SELECT id, title, org_name, category, required_skills FROM opportunities WHERE status = 'active' LIMIT 8")
      .all();

    try {
      const result = await runCareerCopilot(user.id, {
        workflow: String(workflow),
        prompt: prompt.trim(),
        history: Array.isArray(history) ? history : [],
        context: {
          profile: serializeUser(user),
          skills,
          projects,
          roadmap,
          opportunities,
        },
      });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Career Copilot failed to respond.';
      res.status(502).json({ error: message });
    }
  });

  // --- Vite Dev / Production Static Serving ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Meridian server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Meridian server:', err);
  process.exit(1);
});
