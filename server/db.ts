import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'meridian.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('individual', 'employer', 'institution', 'admin')),
      persona_type TEXT NOT NULL,
      headline TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      current_role TEXT NOT NULL DEFAULT '',
      target_role TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      years_experience INTEGER NOT NULL DEFAULT 0,
      readiness_score INTEGER NOT NULL DEFAULT 65,
      privacy_public INTEGER NOT NULL DEFAULT 1,
      privacy_employer_discovery INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      proficiency INTEGER NOT NULL CHECK (proficiency BETWEEN 0 AND 100),
      evidence_count INTEGER NOT NULL DEFAULT 0,
      verified INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'self',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      role_played TEXT NOT NULL,
      impact_metric TEXT NOT NULL DEFAULT '',
      skills_used TEXT NOT NULL DEFAULT '[]',
      artifact_url TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      verified_status TEXT NOT NULL DEFAULT 'draft',
      evidence_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roadmap_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_role TEXT NOT NULL,
      title TEXT NOT NULL,
      skill_focus TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'project',
      estimated_hours INTEGER NOT NULL DEFAULT 8,
      status TEXT NOT NULL DEFAULT 'planned',
      outcome_link TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'medium',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creator_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      org_name TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      work_mode TEXT NOT NULL DEFAULT 'remote',
      stage TEXT NOT NULL DEFAULT 'startup',
      location TEXT NOT NULL DEFAULT 'Remote',
      compensation TEXT NOT NULL DEFAULT '',
      required_skills TEXT NOT NULL DEFAULT '[]',
      transferable_skills TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'applied',
      match_score INTEGER NOT NULL DEFAULT 75,
      match_rationale TEXT NOT NULL DEFAULT '',
      cover_evidence TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creator_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      org_name TEXT NOT NULL,
      title TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'intermediate',
      domain TEXT NOT NULL,
      skills_tested TEXT NOT NULL DEFAULT '[]',
      prompt_brief TEXT NOT NULL,
      reward_or_outcome TEXT NOT NULL,
      deadline TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS challenge_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challenge_id INTEGER NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      submission_summary TEXT NOT NULL,
      artifact_url TEXT NOT NULL DEFAULT '',
      ai_feedback TEXT NOT NULL DEFAULT '',
      rubric_score INTEGER NOT NULL DEFAULT 0,
      verified_badge INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_circles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      description TEXT NOT NULL,
      member_count INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS community_threads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      circle_id INTEGER NOT NULL REFERENCES community_circles(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      thread_type TEXT NOT NULL DEFAULT 'discussion',
      skills_tags TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mentorship_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      topic TEXT NOT NULL,
      goal TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_tab TEXT NOT NULL DEFAULT 'intelligence',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS institution_cohorts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      institution_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cohort_name TEXT NOT NULL,
      graduation_year INTEGER NOT NULL,
      student_count INTEGER NOT NULL,
      avg_readiness INTEGER NOT NULL,
      top_gap_skills TEXT NOT NULL DEFAULT '[]',
      placement_rate INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      feature TEXT NOT NULL,
      model TEXT NOT NULL,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'success',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS career_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      report_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export function seedIfEmpty(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count > 0) return;

  const placeholderHash = hashPassword(crypto.randomBytes(24).toString('hex'));

  const insertUser = db.prepare(`
    INSERT INTO users (
      email, password_hash, name, role, persona_type, headline, location, avatar_url,
      current_role, target_role, bio, years_experience, readiness_score, privacy_public,
      privacy_employer_discovery, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1)
  `);

  const mayaId = Number(insertUser.run(
    'maya@meridian.dev',
    placeholderHash,
    'Maya Lin',
    'individual',
    'professional',
    'Applied Systems Engineer · Transitioning to AI Product Architecture',
    'San Francisco, CA',
    '/src/assets/images/avatar_individual_maya_1796358601378.jpg',
    'Full-Stack Systems Engineer',
    'AI Systems & Product Architect',
    'Builder focused on low-latency evaluation pipelines, developer tooling, and human-centered workflow automation. Seeking high-leverage architecture roles where technical execution meets product strategy.',
    4,
    84
  ).lastInsertRowid);

  const marcusId = Number(insertUser.run(
    'marcus@meridian.dev',
    placeholderHash,
    'Marcus Thorne',
    'individual',
    'career_switcher',
    'Quantitative Operations Lead · Pivoting to Climate Data Engineering',
    'Austin, TX',
    '',
    'Operations & Supply Chain Analyst',
    'Climate Systems Data Engineer',
    'Seven years optimizing multi-echelon logistics networks; applying causal inference and geospatial SQL modeling to grid decarbonization.',
    7,
    78
  ).lastInsertRowid);

  const soraId = Number(insertUser.run(
    'sora@meridian.dev',
    placeholderHash,
    'Sora Takahashi',
    'individual',
    'graduate',
    'MS Robotics Graduate · Edge Computer Vision & Embedded Rust',
    'Seattle, WA',
    '',
    'Graduate Robotics Researcher',
    'Autonomous Perception Engineer',
    'Published thesis work on quantized vision transformers running under 12W power envelopes on ARM edge nodes.',
    1,
    81
  ).lastInsertRowid);

  const danielId = Number(insertUser.run(
    'daniel@helixlabs.ai',
    placeholderHash,
    'Daniel Vance',
    'employer',
    'employer',
    'VP of Engineering · Helix Climate & Grid Systems',
    'New York, NY',
    '/src/assets/images/avatar_employer_daniel_1796358600803.jpg',
    'VP of Engineering',
    'Scaling Distributed AI Talent',
    'Hiring builders through verifiable architecture challenges and real-world system evidence rather than keyword-filtered resumes.',
    12,
    95
  ).lastInsertRowid);

  const priyaId = Number(insertUser.run(
    'priya@meridian.dev',
    placeholderHash,
    'Priya Nair',
    'individual',
    'professional',
    'Principal Distributed Systems Architect & Meridian Mentor',
    'Boston, MA',
    '/src/assets/images/avatar_mentor_priya_1796358601428.jpg',
    'Principal Systems Architect',
    'Technical Leadership & Mentorship',
    '15+ years designing fault-tolerant consensus engines and mentoring emerging engineers transitioning from individual contributor to system architect.',
    15,
    96
  ).lastInsertRowid);

  const institutionId = Number(insertUser.run(
    'dean@northbridge.edu',
    placeholderHash,
    'Dr. Elena Rostova',
    'institution',
    'institution',
    'Director of Career Outcomes · Northbridge Institute of Technology',
    'Chicago, IL',
    '',
    'Director of Career Intelligence',
    'Cohort Employability Alignment',
    'Partnering with frontier engineering teams to bridge academic curricula and live industry capability gaps.',
    14,
    90
  ).lastInsertRowid);

  const adminId = Number(insertUser.run(
    'admin@meridian.dev',
    placeholderHash,
    'Platform Steward',
    'admin',
    'admin',
    'Ecosystem Governance & Verification Lead',
    'Remote',
    '',
    'Ecosystem Administrator',
    'Trust, Safety & AI Telemetry',
    'Overseeing opportunity verification, employer trust standards, and responsible AI model performance across Meridian.',
    10,
    98
  ).lastInsertRowid);

  const insertSkill = db.prepare(`
    INSERT INTO skills (user_id, name, category, proficiency, evidence_count, verified, source)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const mayaSkills: Array<[string, string, number, number, number, string]> = [
    ['TypeScript & Node Architecture', 'Engineering', 92, 4, 1, 'project'],
    ['Distributed Telemetry Pipelines', 'Systems', 86, 3, 1, 'challenge'],
    ['LLM Evaluation & Guardrails', 'AI Architecture', 84, 2, 1, 'project'],
    ['PostgreSQL & Query Optimization', 'Data', 80, 2, 1, 'project'],
    ['Product Systems Strategy', 'Leadership', 76, 1, 0, 'assessment'],
    ['Rust / High-Throughput Workers', 'Systems', 58, 1, 0, 'self'],
    ['Multi-Tenant Security Modeling', 'Architecture', 68, 1, 1, 'challenge'],
  ];
  for (const s of mayaSkills) {
    insertSkill.run(mayaId, ...s);
  }

  insertSkill.run(marcusId, 'Causal Forecasting & Python', 'Data', 88, 3, 1, 'project');
  insertSkill.run(marcusId, 'Supply Chain Optimization', 'Domain', 91, 4, 1, 'project');
  insertSkill.run(marcusId, 'Geospatial SQL (PostGIS)', 'Data', 74, 2, 1, 'challenge');
  insertSkill.run(marcusId, 'Streaming Kafka Pipelines', 'Systems', 52, 0, 0, 'self');

  insertSkill.run(soraId, 'Embedded Rust & C++', 'Systems', 87, 3, 1, 'project');
  insertSkill.run(soraId, 'Edge Computer Vision', 'AI Architecture', 89, 2, 1, 'project');
  insertSkill.run(soraId, 'ROS2 & Sensor Fusion', 'Robotics', 82, 2, 1, 'challenge');

  const insertProject = db.prepare(`
    INSERT INTO projects (
      user_id, title, summary, role_played, impact_metric, skills_used, artifact_url, image_url, verified_status, evidence_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProject.run(
    mayaId,
    'Deterministic AI Evaluation Harness for Enterprise Workflows',
    'Architected a replayable evaluation harness testing prompt regressions, structured JSON schema adherence, and latency budgets across 14 production customer pipelines.',
    'Lead Systems Architect',
    'Reduced production regression incidents by 64% across 120k weekly runs',
    JSON.stringify(['TypeScript & Node Architecture', 'LLM Evaluation & Guardrails', 'PostgreSQL & Query Optimization']),
    'https://github.com/meridian-evidence/eval-harness',
    '/src/assets/images/project_system_architecture_1796358601677.jpg',
    'verified',
    'Independently validated via Helix Systems architecture rubric (91/100).'
  );

  insertProject.run(
    mayaId,
    'Zero-Downtime Event Ingestion & Backpressure Broker',
    'Designed an adaptive queue broker with token-bucket rate limiting and automatic dead-letter replay for bursty IoT sensor streams.',
    'Core Infrastructure Engineer',
    'Sustained 18,400 events/sec at p99 latency under 24ms',
    JSON.stringify(['Distributed Telemetry Pipelines', 'TypeScript & Node Architecture', 'Multi-Tenant Security Modeling']),
    'https://github.com/meridian-evidence/backpressure-broker',
    '',
    'peer_reviewed',
    'Peer reviewed by Principal Architect Priya Nair in Systems Circle.'
  );

  insertProject.run(
    marcusId,
    'Regional Freight Decarbonization Simulation Model',
    'Built an interactive geospatial routing model comparing electric drayage corridors against legacy diesel hubs across 140 distribution nodes.',
    'Lead Quantitative Modeler',
    'Identified 22% cost-neutral emissions reduction across pilot corridors',
    JSON.stringify(['Causal Forecasting & Python', 'Supply Chain Optimization', 'Geospatial SQL (PostGIS)']),
    'https://github.com/meridian-evidence/freight-decarb',
    '',
    'verified',
    'Submitted and verified in Climate Grid Analytics Challenge.'
  );

  insertProject.run(
    soraId,
    'Sub-12W Edge Vision Obstacle Avoidance Pipeline',
    'Quantized depth estimation and optical flow pipeline deployed on Jetson Orin Nano for autonomous warehouse inspection drones.',
    'Robotics Perception Lead',
    'Achieved 48 FPS inference at 10.8W thermal envelope',
    JSON.stringify(['Embedded Rust & C++', 'Edge Computer Vision', 'ROS2 & Sensor Fusion']),
    'https://github.com/meridian-evidence/edge-vision-nav',
    '',
    'verified',
    'Thesis benchmark reproducible in containerized test suite.'
  );

  const insertRoadmap = db.prepare(`
    INSERT INTO roadmap_items (user_id, target_role, title, skill_focus, type, estimated_hours, status, outcome_link, priority)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertRoadmap.run(
    mayaId,
    'AI Systems & Product Architect',
    'Complete Helix Grid Telemetry Rate-Limiter Challenge',
    'Rust / High-Throughput Workers',
    'challenge',
    10,
    'in_progress',
    'challenges',
    'high'
  );
  insertRoadmap.run(
    mayaId,
    'AI Systems & Product Architect',
    'Publish Multi-Region Tenant Isolation Architecture Brief',
    'Multi-Tenant Security Modeling',
    'project',
    14,
    'planned',
    'portfolio',
    'high'
  );
  insertRoadmap.run(
    mayaId,
    'AI Systems & Product Architect',
    'Executive Product Trade-off Calibration Session with Priya Nair',
    'Product Systems Strategy',
    'mentorship',
    4,
    'completed',
    'community',
    'medium'
  );

  const insertOpp = db.prepare(`
    INSERT INTO opportunities (
      creator_user_id, org_name, title, category, work_mode, stage, location,
      compensation, required_skills, transferable_skills, description, verified, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'active')
  `);

  const opp1 = Number(insertOpp.run(
    danielId,
    'Helix Climate Systems',
    'AI Systems Architect — Grid Intelligence',
    'full_time',
    'hybrid',
    'startup',
    'New York / Remote Hybrid',
    '$175k - $210k + Equity',
    JSON.stringify(['Distributed Telemetry Pipelines', 'LLM Evaluation & Guardrails', 'TypeScript & Node Architecture']),
    JSON.stringify(['Supply Chain Optimization', 'Causal Forecasting & Python']),
    'Lead the architecture of real-time grid forecasting and deterministic AI decision pipelines. We prioritize verified systems evidence over traditional years-of-title filters.'
  ).lastInsertRowid);

  const opp2 = Number(insertOpp.run(
    danielId,
    'Helix Climate Systems',
    'Edge Telemetry Residency & Apprenticeship',
    'apprenticeship',
    'remote',
    'startup',
    'Remote (North America)',
    '$8,500 / month · 16 weeks',
    JSON.stringify(['PostgreSQL & Query Optimization', 'TypeScript & Node Architecture']),
    JSON.stringify(['Quantitative Operations', 'Systems Debugging']),
    'Paid 16-week engineering apprenticeship turning strong generalist builders into production distributed systems engineers through paired architecture reviews.'
  ).lastInsertRowid);

  const opp3 = Number(insertOpp.run(
    institutionId,
    'Northbridge Applied AI Lab',
    'Visiting Research Fellow: Verifiable Model Auditing',
    'research',
    'hybrid',
    'research_lab',
    'Chicago, IL / Hybrid',
    '$6,000 / mo Fellowship Grant',
    JSON.stringify(['LLM Evaluation & Guardrails', 'Python / Statistical Testing']),
    JSON.stringify(['Causal Forecasting & Python', 'Product Systems Strategy']),
    'Collaborate with faculty and industry fellows to publish open-source evaluation benchmarks for safety-critical enterprise AI deployments.'
  ).lastInsertRowid);

  insertOpp.run(
    danielId,
    'Meridian Civic Open Challenge',
    'Global Skills & Workforce Mobility Hackathon',
    'hackathon',
    'remote',
    'nonprofit',
    'Global Remote',
    '$25,000 Innovation Pool + Fast-Track Interviews',
    JSON.stringify(['TypeScript & Node Architecture', 'Data Modeling']),
    JSON.stringify(['UX Strategy', 'Operations Research']),
    '48-hour build sprint creating open labor-market transition tools that map adjacent capabilities across displaced industries.'
  );

  insertOpp.run(
    priyaId,
    'Vanguard Architecture Guild',
    'Fractional Principal Architecture Advisory Sprint',
    'freelance',
    'remote',
    'enterprise',
    'Remote',
    '$140 / hr · 12 hrs/week',
    JSON.stringify(['Multi-Tenant Security Modeling', 'Distributed Telemetry Pipelines']),
    JSON.stringify(['Product Systems Strategy']),
    '6-week paid advisory engagement auditing multi-region failover posture and evaluation telemetry for a Series B fintech platform.'
  );

  insertOpp.run(
    institutionId,
    'Pacific Autonomous Mobility',
    'Summer Robotics Perception Internship',
    'internship',
    'onsite',
    'startup',
    'Seattle, WA',
    '$52 / hr + Housing Stipend',
    JSON.stringify(['Embedded Rust & C++', 'Edge Computer Vision', 'ROS2 & Sensor Fusion']),
    JSON.stringify(['Signal Processing']),
    'Join the onboard perception squad deploying real-time sensor fusion models on low-power fleet hardware.'
  );

  const insertChallenge = db.prepare(`
    INSERT INTO challenges (
      creator_user_id, org_name, title, difficulty, domain, skills_tested, prompt_brief, reward_or_outcome, deadline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const ch1 = Number(insertChallenge.run(
    danielId,
    'Helix Climate Systems',
    'Design a Fault-Tolerant Grid Telemetry Ingestion Engine',
    'advanced',
    'Distributed Systems',
    JSON.stringify(['Distributed Telemetry Pipelines', 'Multi-Tenant Security Modeling', 'Rust / High-Throughput Workers']),
    'Architect and document an ingestion pipeline capable of handling 50k regional substation events/sec with deterministic replay, schema validation, and tenant isolation.',
    'Verified Distributed Architecture Credential + Guaranteed Technical Screen at Helix',
    '2026-12-28'
  ).lastInsertRowid);

  const ch2 = Number(insertChallenge.run(
    institutionId,
    'Northbridge Applied AI Lab',
    'Deterministic Prompt Regression Suite for Financial Compliance',
    'intermediate',
    'AI Systems & Evaluation',
    JSON.stringify(['LLM Evaluation & Guardrails', 'TypeScript & Node Architecture']),
    'Build an evaluation rubric and automated test matrix catching hallucinated citations and malformed schema outputs before deployment.',
    'Verified AI Evaluation Credential + Research Lab Shortlist',
    '2027-01-15'
  ).lastInsertRowid);

  insertChallenge.run(
    danielId,
    'Helix Climate Systems',
    'Geospatial Substation Load Anomaly Detector',
    'foundational',
    'Climate Data Engineering',
    JSON.stringify(['Geospatial SQL (PostGIS)', 'Causal Forecasting & Python']),
    'Analyze a synthetic regional feeder dataset to isolate weather-correlated load spikes and propose a cost-optimal storage dispatch plan.',
    'Verified Climate Analytics Credential + Apprenticeship Fast-Track',
    '2027-01-30'
  );

  const insertSub = db.prepare(`
    INSERT INTO challenge_submissions (
      challenge_id, user_id, submission_summary, artifact_url, ai_feedback, rubric_score, verified_badge
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertSub.run(
    ch2,
    mayaId,
    'Implemented a 42-case deterministic regression harness enforcing strict JSON schema boundaries, citation span checks, and p95 latency gates.',
    'https://github.com/meridian-evidence/compliance-eval-suite',
    'Strong deterministic boundary enforcement and reproducible scoring fixtures. Recommend adding adversarial multi-turn prompt injection cases to reach principal-level coverage.',
    91,
    1
  );

  const insertApp = db.prepare(`
    INSERT INTO applications (opportunity_id, user_id, status, match_score, match_rationale, cover_evidence)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertApp.run(
    opp1,
    mayaId,
    'interview',
    92,
    'Verified evaluation harness and 18.4k events/sec telemetry broker directly prove readiness for Helix Grid Intelligence architecture.',
    'Attaching verified Deterministic AI Evaluation Harness (64% regression drop) and Backpressure Broker evidence.'
  );
  insertApp.run(
    opp3,
    mayaId,
    'saved',
    86,
    'Strong overlap in verifiable AI evaluation pipelines; mentorship in research publishing bridges the remaining gap.',
    ''
  );
  insertApp.run(
    opp2,
    marcusId,
    'reviewing',
    84,
    'High transferable systems optimization capability from 7 years of supply chain modeling.',
    'Freight Decarbonization Simulation Model demonstrates strong causal modeling rigor.'
  );

  const insertCircle = db.prepare(`
    INSERT INTO community_circles (name, domain, description, member_count)
    VALUES (?, ?, ?, ?)
  `);

  const c1 = Number(insertCircle.run(
    'AI Systems & Evaluation Architects',
    'AI Engineering',
    'Practitioners building deterministic harnesses, observability, and reliable agentic production workflows.',
    428
  ).lastInsertRowid);
  const c2 = Number(insertCircle.run(
    'Career Switchers into Climate & Frontier Tech',
    'Career Mobility',
    'Translating domain expertise from operations, finance, and science into climate engineering and grid systems.',
    312
  ).lastInsertRowid);
  insertCircle.run(
    'Verified Open-Source Collaboration Guild',
    'Project Collaboration',
    'Cross-disciplinary builders teaming up on portfolio-grade challenges and employer-sponsored sprints.',
    589
  );

  const insertThread = db.prepare(`
    INSERT INTO community_threads (circle_id, author_id, title, body, thread_type, skills_tags)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertThread.run(
    c1,
    priyaId,
    'Office Hours: Reviewing Distributed Telemetry & Failover Diagrams',
    'Hosting async architecture teardowns this week. Drop a link to your system design project or challenge draft if you want structured principal-level critique on backpressure and tenant isolation.',
    'mentorship_offer',
    JSON.stringify(['Distributed Telemetry Pipelines', 'Multi-Tenant Security Modeling'])
  );
  insertThread.run(
    c1,
    mayaId,
    'Seeking Collaborator for Open Evaluation Benchmark Dataset',
    'Expanding my deterministic eval harness to cover multi-hop tool invocation errors. Looking for a data engineer or security analyst to co-author 30 adversarial test fixtures.',
    'collaboration',
    JSON.stringify(['LLM Evaluation & Guardrails', 'TypeScript & Node Architecture'])
  );
  insertThread.run(
    c2,
    marcusId,
    'How I Mapped Logistics Optimization to Grid Decarbonization',
    'Sharing the exact capability translation framework that helped me turn 7 years of freight modeling into a verified climate data portfolio.',
    'discussion',
    JSON.stringify(['Causal Forecasting & Python', 'Supply Chain Optimization'])
  );

  const insertMentor = db.prepare(`
    INSERT INTO mentorship_requests (mentor_id, mentee_id, topic, goal, status)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertMentor.run(
    priyaId,
    mayaId,
    'Staff-Level Architecture Trade-off Framing',
    'Preparing for Helix AI Systems Architect final architecture review.',
    'accepted'
  );

  const insertCohort = db.prepare(`
    INSERT INTO institution_cohorts (institution_user_id, cohort_name, graduation_year, student_count, avg_readiness, top_gap_skills, placement_rate)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertCohort.run(
    institutionId,
    'B.S. Computer Science & AI Systems',
    2026,
    184,
    79,
    JSON.stringify(['Distributed Telemetry Pipelines', 'Multi-Tenant Security Modeling', 'Production Testing']),
    88
  );
  insertCohort.run(
    institutionId,
    'M.S. Climate Data & Computational Engineering',
    2026,
    62,
    83,
    JSON.stringify(['Streaming Kafka Pipelines', 'Cloud Cost Governance']),
    92
  );
  insertCohort.run(
    institutionId,
    'Undergraduate Applied Mathematics',
    2027,
    115,
    67,
    JSON.stringify(['TypeScript & Node Architecture', 'LLM Evaluation & Guardrails', 'Git Collaboration Workflows']),
    74
  );

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, body, link_tab, is_read)
    VALUES (?, ?, ?, ?, 0)
  `);
  insertNotif.run(
    mayaId,
    'Interview Stage Reached at Helix Climate Systems',
    'Daniel Vance reviewed your Deterministic AI Evaluation Harness and advanced you to the Architecture Panel.',
    'opportunities'
  );
  insertNotif.run(
    mayaId,
    'Skill Gap Bridge Recommended',
    'Completing the Helix Grid Telemetry challenge would raise your AI Systems Architect readiness from 84 to 92.',
    'challenges'
  );
  insertNotif.run(
    danielId,
    'High-Match Candidate Evidence Verified',
    'Maya Lin earned a 91/100 verified evaluation credential aligned with your AI Systems Architect opening.',
    'employer'
  );

  const insertAiLog = db.prepare(`
    INSERT INTO ai_usage_logs (user_id, feature, model, latency_ms, status)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertAiLog.run(mayaId, 'career_intelligence', 'gemini-4-hydrogen', 1180, 'success');
  insertAiLog.run(mayaId, 'challenge_evaluation', 'gemini-4-hydrogen', 1420, 'success');
  insertAiLog.run(marcusId, 'skill_gap_roadmap', 'gemini-4-hydrogen', 1310, 'success');

  const seededReport = {
    readinessScore: 84,
    executiveSummary:
      'Maya demonstrates production-grade TypeScript architecture and rare deterministic AI evaluation rigor. Closing multi-tenant isolation and high-throughput systems exposure unlocks Staff AI Systems Architect roles within 8–12 weeks.',
    hiddenTalents: [
      {
        talent: 'Deterministic Verification Thinking',
        evidence: 'Built a 120k-run evaluation harness reducing regressions by 64%',
        whyItMatters: 'Most AI engineers ship brittle prompts; teams urgently need engineers who treat model reliability as systems engineering.'
      },
      {
        talent: 'Backpressure & Reliability Instincts',
        evidence: '18.4k events/sec queue broker with dead-letter replay',
        whyItMatters: 'Bridges the gap between experimental prototypes and enterprise-grade SLAs.'
      }
    ],
    transferableSkills: [
      {
        skill: 'Event Queue Backpressure Design',
        fromDomain: 'IoT Infrastructure',
        toDomain: 'LLM Streaming & Agentic Orchestration'
      },
      {
        skill: 'Schema Contract Enforcement',
        fromDomain: 'API Backend Engineering',
        toDomain: 'AI Guardrails & Structured Tooling'
      }
    ],
    predictedDirections: [
      {
        roleTitle: 'AI Systems & Product Architect',
        fitPercentage: 91,
        timeframe: 'Ready within 6–8 weeks',
        rationale: 'Direct alignment between verified evaluation harness work and production AI reliability teams.',
        missingSkills: ['Multi-Tenant Security Modeling', 'Rust / High-Throughput Workers']
      },
      {
        roleTitle: 'Founding Infrastructure Engineer (AI Tooling)',
        fitPercentage: 87,
        timeframe: 'Immediate fit',
        rationale: 'Full-stack ownership plus measurable production latency outcomes.',
        missingSkills: ['Go-to-Market Customer Discovery']
      },
      {
        roleTitle: 'Research Engineer — Model Safety & Evals',
        fitPercentage: 82,
        timeframe: '3–4 months with research paper',
        rationale: 'Proven evaluation methodology; needs published benchmark methodology.',
        missingSkills: ['Statistical Power Analysis']
      }
    ],
    actionPlan: [
      'Complete the Helix Grid Telemetry Ingestion Challenge to verify distributed backpressure at 50k/sec scale.',
      'Document tenant isolation boundaries in your next portfolio artifact to raise architecture readiness.',
      'Leverage your verified 91/100 evaluation credential when interviewing with Helix Climate Systems.'
    ]
  };
  db.prepare('INSERT INTO career_reports (user_id, report_json) VALUES (?, ?)').run(
    mayaId,
    JSON.stringify(seededReport)
  );
}

initSchema();
seedIfEmpty();
