import crypto from 'node:crypto';
import { Router } from 'express';
import { asBytes, execute, parseJson, queryAll, queryOne } from '../db.js';
import { requireAuth, requireProjectRole } from '../middleware/auth.js';
import { getRoomData, getRoomDocState, restoreRoomFromState } from '../ws/yjsServer.js';
import { computeSnapshotDiff } from '../utils/diff.js';

export const snapshotsRouter = Router({ mergeParams: true });

snapshotsRouter.use(requireAuth);

snapshotsRouter.get('/', requireProjectRole('VIEWER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT s.id, s.project_id, s.name, s.description, s.summary_json,
            s.created_by_id, s.created_at, u.name AS created_by_name
     FROM snapshots s
     JOIN users u ON u.id = s.created_by_id
     WHERE s.project_id = ?
     ORDER BY s.created_at DESC`,
    [projectId],
  );

  res.json({
    snapshots: rows.map((r) => {
      const summary = parseJson<{ nodeCount?: number; edgeCount?: number }>(r.summary_json, {});
      return {
        id: String(r.id),
        projectId: String(r.project_id),
        name: String(r.name),
        description: String(r.description ?? ''),
        nodeCount: summary.nodeCount ?? 0,
        edgeCount: summary.edgeCount ?? 0,
        createdById: String(r.created_by_id),
        createdByName: String(r.created_by_name),
        createdAt: String(r.created_at),
      };
    }),
  });
});

snapshotsRouter.post('/', requireProjectRole('EDITOR'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const { name, description = '' } = req.body ?? {};
  if (!name || !String(name).trim()) {
    res.status(400).json({ error: '스냅샷 이름을 입력해 주세요.' });
    return;
  }

  const [docState, docData] = await Promise.all([
    getRoomDocState(projectId),
    getRoomData(projectId),
  ]);

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const summary = {
    nodeCount: docData.nodes.length,
    edgeCount: docData.edges.length,
  };

  await execute(
    `INSERT INTO snapshots (id, project_id, name, description, doc_state, summary_json, created_by_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      projectId,
      String(name).trim(),
      String(description),
      Buffer.from(docState),
      JSON.stringify(summary),
      req.user!.id,
      now,
    ],
  );

  res.status(201).json({
    snapshot: {
      id,
      projectId,
      name: String(name).trim(),
      description: String(description),
      nodeCount: summary.nodeCount,
      edgeCount: summary.edgeCount,
      createdById: req.user!.id,
      createdByName: req.user!.name,
      createdAt: now,
    },
  });
});

snapshotsRouter.get('/diff', requireProjectRole('VIEWER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const fromId = String(req.query.from || '');
  const toId = String(req.query.to || 'current');

  if (!fromId) {
    res.status(400).json({ error: '비교할 기준 스냅샷(from)을 선택해 주세요.' });
    return;
  }

  const fromRow = await queryOne<{ id: string; name: string; doc_state: unknown }>(
    'SELECT id, name, doc_state FROM snapshots WHERE id = ? AND project_id = ?',
    [fromId, projectId],
  );
  const fromState = asBytes(fromRow?.doc_state);
  if (!fromRow || !fromState) {
    res.status(404).json({ error: '기준 스냅샷을 찾을 수 없습니다.' });
    return;
  }

  let toMeta = { id: 'current', name: '현재 상태' };
  let toState: Uint8Array;
  if (toId === 'current') {
    toState = await getRoomDocState(projectId);
  } else {
    const toRow = await queryOne<{ id: string; name: string; doc_state: unknown }>(
      'SELECT id, name, doc_state FROM snapshots WHERE id = ? AND project_id = ?',
      [toId, projectId],
    );
    const parsed = asBytes(toRow?.doc_state);
    if (!toRow || !parsed) {
      res.status(404).json({ error: '대상 스냅샷을 찾을 수 없습니다.' });
      return;
    }
    toMeta = { id: toRow.id, name: toRow.name };
    toState = parsed;
  }

  const diff = computeSnapshotDiff(
    { id: fromRow.id, name: fromRow.name },
    fromState,
    toMeta,
    toState,
  );
  res.json({ diff });
});

snapshotsRouter.post('/:snapshotId/restore', requireProjectRole('EDITOR'), async (req, res) => {
  const { projectId, snapshotId } = req.params as Record<string, string>;
  const row = await queryOne<{ name: string; doc_state: unknown }>(
    'SELECT name, doc_state FROM snapshots WHERE id = ? AND project_id = ?',
    [snapshotId, projectId],
  );
  const state = asBytes(row?.doc_state);
  if (!row || !state) {
    res.status(404).json({ error: '스냅샷을 찾을 수 없습니다.' });
    return;
  }

  await restoreRoomFromState(projectId, state);
  res.json({ ok: true, restoredName: row.name });
});
