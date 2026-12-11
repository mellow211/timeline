import crypto from 'node:crypto';
import { Router } from 'express';
import { asBool, execute, queryAll, queryOne } from '../db.js';
import { requireAuth, requireProjectRole } from '../middleware/auth.js';
import { syncDataTypesToRoom } from '../ws/yjsServer.js';

export const dataTypesRouter = Router({ mergeParams: true });

dataTypesRouter.use(requireAuth);

async function listDataTypes(projectId: string) {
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

dataTypesRouter.get('/', requireProjectRole('VIEWER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const dataTypes = await listDataTypes(projectId);
  res.json({ dataTypes });
});

dataTypesRouter.post('/', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const { key, label, color = '#0891b2', icon = 'database', description = '' } = req.body ?? {};
  const cleanKey = String(key || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');

  if (!cleanKey || !label) {
    res.status(400).json({ error: '유형 키(영문/숫자)와 이름을 입력해 주세요.' });
    return;
  }

  const existing = await queryOne(
    'SELECT id FROM data_type_configs WHERE project_id = ? AND type_key = ?',
    [projectId, cleanKey],
  );
  if (existing) {
    res.status(409).json({ error: '이미 존재하는 데이터 유형 키입니다.' });
    return;
  }

  const current = await listDataTypes(projectId);
  await execute(
    `INSERT INTO data_type_configs (id, project_id, type_key, label, color, icon, description, is_default, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      projectId,
      cleanKey,
      String(label).trim(),
      String(color),
      String(icon),
      String(description),
      0,
      current.length,
    ],
  );

  const dataTypes = await listDataTypes(projectId);
  await syncDataTypesToRoom(projectId, dataTypes);
  res.status(201).json({ dataTypes });
});

dataTypesRouter.patch('/:dataTypeId', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId, dataTypeId } = req.params as Record<string, string>;
  const { label, color, icon, description } = req.body ?? {};
  const row = await queryOne<Record<string, unknown>>(
    'SELECT * FROM data_type_configs WHERE id = ? AND project_id = ?',
    [dataTypeId, projectId],
  );
  if (!row) {
    res.status(404).json({ error: '데이터 유형을 찾을 수 없습니다.' });
    return;
  }

  await execute(
    `UPDATE data_type_configs SET label = ?, color = ?, icon = ?, description = ?
     WHERE id = ? AND project_id = ?`,
    [
      label ? String(label).trim() : String(row.label),
      color ? String(color) : String(row.color),
      icon ? String(icon) : String(row.icon),
      description !== undefined ? String(description) : String(row.description),
      dataTypeId,
      projectId,
    ],
  );

  const dataTypes = await listDataTypes(projectId);
  await syncDataTypesToRoom(projectId, dataTypes);
  res.json({ dataTypes });
});

dataTypesRouter.delete('/:dataTypeId', requireProjectRole('OWNER'), async (req, res) => {
  const { projectId, dataTypeId } = req.params as Record<string, string>;
  const row = await queryOne<{ is_default: unknown }>(
    'SELECT is_default FROM data_type_configs WHERE id = ? AND project_id = ?',
    [dataTypeId, projectId],
  );
  if (!row) {
    res.status(404).json({ error: '데이터 유형을 찾을 수 없습니다.' });
    return;
  }
  if (asBool(row.is_default)) {
    res.status(400).json({ error: '기본 데이터 유형 4종은 삭제할 수 없습니다. 이름/색상/아이콘은 수정할 수 있습니다.' });
    return;
  }

  await execute('DELETE FROM data_type_configs WHERE id = ? AND project_id = ?', [
    dataTypeId,
    projectId,
  ]);
  const dataTypes = await listDataTypes(projectId);
  await syncDataTypesToRoom(projectId, dataTypes);
  res.json({ dataTypes });
});
