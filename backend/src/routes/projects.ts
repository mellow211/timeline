import crypto from 'node:crypto';
import { Router } from 'express';
import { DEFAULT_DATA_TYPES, type ProjectRole, TOPIC_COLORS } from '@timeline/shared';
import { asBool, execute, parseJson, queryAll, queryOne } from '../db.js';
import { requireAuth, requireProjectRole } from '../middleware/auth.js';
import { syncTopicsToRoom } from '../ws/yjsServer.js';

export const projectsRouter = Router();

projectsRouter.use(requireAuth);

async function fetchProjectTopics(projectId: string) {
  const rows = await queryAll<Record<string, unknown>>(
    'SELECT * FROM research_topics WHERE project_id = ? ORDER BY sort_order ASC',
    [projectId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    name: String(r.name),
    color: String(r.color),
    ownerIds: parseJson<string[]>(r.owner_ids, []),
    description: String(r.description ?? ''),
    sortOrder: Number(r.sort_order ?? 0),
  }));
}

async function fetchProjectDataTypes(projectId: string) {
  const rows = await queryAll<Record<string, unknown>>(
    'SELECT * FROM data_type_configs WHERE project_id = ? ORDER BY sort_order ASC',
    [projectId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    key: String(r.type_key),
    label: String(r.label),
    color: String(r.color),
    icon: String(r.icon),
    description: String(r.description ?? ''),
    isDefault: asBool(r.is_default),
    sortOrder: Number(r.sort_order ?? 0),
  }));
}

async function fetchProjectMembers(projectId: string) {
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT pm.id, pm.project_id, pm.user_id, pm.role,
            u.name, u.email, u.avatar_color
     FROM project_members pm
     JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = ?
     ORDER BY CASE pm.role
       WHEN 'OWNER' THEN 1
       WHEN 'EDITOR' THEN 2
       WHEN 'COMMENTER' THEN 3
       ELSE 4
     END, u.name ASC`,
    [projectId],
  );
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    userId: String(r.user_id),
    role: r.role as ProjectRole,
    user: {
      id: String(r.user_id),
      name: String(r.name),
      email: String(r.email),
      avatarColor: String(r.avatar_color),
    },
  }));
}

// List projects the current user belongs to
projectsRouter.get('/', async (req, res) => {
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT p.id, p.name, p.description, p.period_start, p.period_end, p.years,
            p.created_at, p.updated_at, pm.role AS my_role,
            (SELECT COUNT(*) FROM flow_nodes n WHERE n.project_id = p.id) AS node_count,
            (SELECT COUNT(*) FROM flow_edges e WHERE e.project_id = p.id) AS edge_count,
            (SELECT COUNT(*) FROM project_members m WHERE m.project_id = p.id) AS member_count
     FROM projects p
     JOIN project_members pm ON pm.project_id = p.id
     WHERE pm.user_id = ?
     ORDER BY p.updated_at DESC`,
    [req.user!.id],
  );

  res.json({
    projects: rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      description: String(r.description ?? ''),
      periodStart: Number(r.period_start),
      periodEnd: Number(r.period_end),
      years: Number(r.years),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      myRole: r.my_role as ProjectRole,
      nodeCount: Number(r.node_count ?? 0),
      edgeCount: Number(r.edge_count ?? 0),
      memberCount: Number(r.member_count ?? 0),
    })),
  });
});

// Create a new project with default data types and platform node
projectsRouter.post('/', async (req, res) => {
  const { name, description = '', periodStart = 2026, years = 5 } = req.body ?? {};
  if (!name || !String(name).trim()) {
    res.status(400).json({ error: '프로젝트 이름을 입력해 주세요.' });
    return;
  }

  const id = crypto.randomUUID();
  const numYears = Math.max(1, Math.min(10, Number(years) || 5));
  const start = Number(periodStart) || 2026;
  const end = start + numYears - 1;
  const now = new Date().toISOString();

  await execute(
    `INSERT INTO projects (id, name, description, period_start, period_end, years, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, String(name).trim(), String(description), start, end, numYears, now, now],
  );

  await execute(
    'INSERT INTO project_members (id, project_id, user_id, role) VALUES (?, ?, ?, ?)',
    [crypto.randomUUID(), id, req.user!.id, 'OWNER'],
  );

  for (let i = 0; i < DEFAULT_DATA_TYPES.length; i++) {
    const dt = DEFAULT_DATA_TYPES[i];
    await execute(
      `INSERT INTO data_type_configs (id, project_id, type_key, label, color, icon, description, is_default, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), id, dt.key, dt.label, dt.color, dt.icon, dt.description, 1, i],
    );
  }

  // Add default common platform background node
  await execute(
    `INSERT INTO flow_nodes (
      id, project_id, kind, name, year_start, year_end, status, security_level, description, pos_x, pos_y, width, height
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      id,
      'PLATFORM',
      '공통 연구 데이터 플랫폼',
      1,
      numYears,
      'PLAN',
      'INTERNAL',
      '모든 연구주제가 올라가는 공통 기반 영역',
      60,
      40,
      1180,
      620,
    ],
  );

  res.status(201).json({
    project: {
      id,
      name: String(name).trim(),
      description: String(description),
      periodStart: start,
      periodEnd: end,
      years: numYears,
      createdAt: now,
      updatedAt: now,
      myRole: 'OWNER',
    },
  });
});

// Get full project detail (metadata, members, topics, data types)
projectsRouter.get('/:projectId', requireProjectRole('VIEWER'), async (req, res) => {
  const { projectId } = req.params;
  const row = await queryOne<Record<string, unknown>>(
    'SELECT id, name, description, period_start, period_end, years, created_at, updated_at FROM projects WHERE id = ?',
    [projectId],
  );
  if (!row) {
    res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });
    return;
  }

  const [members, topics, dataTypes] = await Promise.all([
    fetchProjectMembers(projectId),
    fetchProjectTopics(projectId),
    fetchProjectDataTypes(projectId),
  ]);

  res.json({
    project: {
      id: String(row.id),
      name: String(row.name),
      description: String(row.description ?? ''),
      periodStart: Number(row.period_start),
      periodEnd: Number(row.period_end),
      years: Number(row.years),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      myRole: req.projectRole,
    },
    members,
    topics,
    dataTypes,
  });
});

// Update project metadata
projectsRouter.patch('/:projectId', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId } = req.params;
  const { name, description } = req.body ?? {};
  const now = new Date().toISOString();

  const existing = await queryOne<{ name: string; description: string }>(
    'SELECT name, description FROM projects WHERE id = ?',
    [projectId],
  );
  if (!existing) {
    res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });
    return;
  }

  await execute('UPDATE projects SET name = ?, description = ?, updated_at = ? WHERE id = ?', [
    name ? String(name).trim() : existing.name,
    description !== undefined ? String(description) : existing.description,
    now,
    projectId,
  ]);

  res.json({ ok: true });
});

// Delete project
projectsRouter.delete('/:projectId', requireProjectRole('OWNER'), async (req, res) => {
  await execute('DELETE FROM projects WHERE id = ?', [req.params.projectId]);
  res.json({ ok: true });
});

// Add/update project member by email
projectsRouter.post('/:projectId/members', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId } = req.params;
  const { email, role = 'EDITOR' } = req.body ?? {};
  const validRoles: ProjectRole[] = ['OWNER', 'EDITOR', 'COMMENTER', 'VIEWER'];
  if (!email || !validRoles.includes(role)) {
    res.status(400).json({ error: '유효한 이메일과 역할을 입력해 주세요.' });
    return;
  }

  const user = await queryOne<{ id: string }>(
    'SELECT id FROM users WHERE email = ?',
    [String(email).trim().toLowerCase()],
  );
  if (!user) {
    res.status(404).json({ error: '해당 이메일로 가입된 사용자를 찾을 수 없습니다.' });
    return;
  }

  const existing = await queryOne<{ id: string }>(
    'SELECT id FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, user.id],
  );
  if (existing) {
    await execute('UPDATE project_members SET role = ? WHERE id = ?', [role, existing.id]);
  } else {
    await execute(
      'INSERT INTO project_members (id, project_id, user_id, role) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), projectId, user.id, role],
    );
  }

  const members = await fetchProjectMembers(projectId);
  res.json({ members });
});

projectsRouter.patch('/:projectId/members/:memberId', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId, memberId } = req.params;
  const { role } = req.body ?? {};
  const validRoles: ProjectRole[] = ['OWNER', 'EDITOR', 'COMMENTER', 'VIEWER'];
  if (!validRoles.includes(role)) {
    res.status(400).json({ error: '유효하지 않은 역할입니다.' });
    return;
  }

  await execute('UPDATE project_members SET role = ? WHERE id = ? AND project_id = ?', [
    role,
    memberId,
    projectId,
  ]);
  const members = await fetchProjectMembers(projectId);
  res.json({ members });
});

projectsRouter.delete('/:projectId/members/:memberId', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId, memberId } = req.params;
  await execute('DELETE FROM project_members WHERE id = ? AND project_id = ?', [memberId, projectId]);
  const members = await fetchProjectMembers(projectId);
  res.json({ members });
});

// Research topic CRUD
projectsRouter.post('/:projectId/topics', requireProjectRole('EDITOR'), async (req, res) => {
  const { projectId } = req.params;
  const { name, color, ownerIds = [], description = '' } = req.body ?? {};
  if (!name || !String(name).trim()) {
    res.status(400).json({ error: '연구주제 이름을 입력해 주세요.' });
    return;
  }

  const current = await fetchProjectTopics(projectId);
  const topicColor = color || TOPIC_COLORS[current.length % TOPIC_COLORS.length];
  await execute(
    `INSERT INTO research_topics (id, project_id, name, color, owner_ids, description, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      projectId,
      String(name).trim(),
      topicColor,
      JSON.stringify(ownerIds),
      String(description),
      current.length,
    ],
  );

  const topics = await fetchProjectTopics(projectId);
  await syncTopicsToRoom(projectId, topics);
  res.status(201).json({ topics });
});

projectsRouter.patch('/:projectId/topics/:topicId', requireProjectRole('EDITOR'), async (req, res) => {
  const { projectId, topicId } = req.params;
  const { name, color, ownerIds, description } = req.body ?? {};
  const row = await queryOne<Record<string, unknown>>(
    'SELECT * FROM research_topics WHERE id = ? AND project_id = ?',
    [topicId, projectId],
  );
  if (!row) {
    res.status(404).json({ error: '연구주제를 찾을 수 없습니다.' });
    return;
  }

  await execute(
    `UPDATE research_topics SET name = ?, color = ?, owner_ids = ?, description = ?
     WHERE id = ? AND project_id = ?`,
    [
      name ? String(name).trim() : String(row.name),
      color ? String(color) : String(row.color),
      ownerIds ? JSON.stringify(ownerIds) : String(row.owner_ids),
      description !== undefined ? String(description) : String(row.description),
      topicId,
      projectId,
    ],
  );

  const topics = await fetchProjectTopics(projectId);
  await syncTopicsToRoom(projectId, topics);
  res.json({ topics });
});

projectsRouter.delete('/:projectId/topics/:topicId', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId, topicId } = req.params;
  await execute('DELETE FROM research_topics WHERE id = ? AND project_id = ?', [topicId, projectId]);
  const topics = await fetchProjectTopics(projectId);
  await syncTopicsToRoom(projectId, topics);
  res.json({ topics });
});
