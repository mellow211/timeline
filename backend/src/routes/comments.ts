import crypto from 'node:crypto';
import { Router } from 'express';
import { asBool, execute, parseJson, queryAll, queryOne } from '../db.js';
import { requireAuth, requireProjectRole } from '../middleware/auth.js';

export const commentsRouter = Router({ mergeParams: true });

commentsRouter.use(requireAuth);

function mapCommentRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    projectId: String(r.project_id),
    targetType: r.target_type as 'NODE' | 'EDGE',
    targetId: String(r.target_id),
    parentId: r.parent_id ? String(r.parent_id) : null,
    authorId: String(r.author_id),
    author: {
      id: String(r.author_id),
      name: String(r.author_name),
      email: String(r.author_email),
      avatarColor: String(r.author_avatar_color),
    },
    body: String(r.body),
    mentions: parseJson<string[]>(r.mentions, []),
    resolved: asBool(r.resolved),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

commentsRouter.get('/', requireProjectRole('VIEWER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const { targetType, targetId } = req.query;

  const params: string[] = [projectId];
  let where = 'c.project_id = ?';
  if (targetType && targetId) {
    where += ' AND c.target_type = ? AND c.target_id = ?';
    params.push(String(targetType), String(targetId));
  }

  const rows = await queryAll<Record<string, unknown>>(
    `SELECT c.*, u.name AS author_name, u.email AS author_email, u.avatar_color AS author_avatar_color
     FROM comments c
     JOIN users u ON u.id = c.author_id
     WHERE ${where}
     ORDER BY c.created_at ASC`,
    params,
  );

  res.json({ comments: rows.map(mapCommentRow) });
});

commentsRouter.post('/', requireProjectRole('COMMENTER'), async (req, res) => {
  const { projectId } = req.params as Record<string, string>;
  const { targetType, targetId, parentId = null, body, mentions = [] } = req.body ?? {};
  if (!targetType || !targetId || !body || !String(body).trim()) {
    res.status(400).json({ error: '댓글 대상과 내용을 입력해 주세요.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await execute(
    `INSERT INTO comments (
      id, project_id, target_type, target_id, parent_id, author_id, body, mentions, resolved, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      projectId,
      String(targetType),
      String(targetId),
      parentId ? String(parentId) : null,
      req.user!.id,
      String(body).trim(),
      JSON.stringify(Array.isArray(mentions) ? mentions : []),
      0,
      now,
      now,
    ],
  );

  const row = await queryOne<Record<string, unknown>>(
    `SELECT c.*, u.name AS author_name, u.email AS author_email, u.avatar_color AS author_avatar_color
     FROM comments c
     JOIN users u ON u.id = c.author_id
     WHERE c.id = ?`,
    [id],
  );
  res.status(201).json({ comment: row ? mapCommentRow(row) : null });
});

commentsRouter.patch('/:commentId', requireProjectRole('COMMENTER'), async (req, res) => {
  const { projectId, commentId } = req.params as Record<string, string>;
  const { body, resolved } = req.body ?? {};

  const existing = await queryOne<{ author_id: string; body: string; resolved: unknown }>(
    'SELECT author_id, body, resolved FROM comments WHERE id = ? AND project_id = ?',
    [commentId, projectId],
  );
  if (!existing) {
    res.status(404).json({ error: '댓글을 찾을 수 없습니다.' });
    return;
  }

  const nextBody = body !== undefined ? String(body).trim() : existing.body;
  const nextResolved = resolved !== undefined ? (resolved ? 1 : 0) : asBool(existing.resolved) ? 1 : 0;
  const now = new Date().toISOString();

  await execute(
    'UPDATE comments SET body = ?, resolved = ?, updated_at = ? WHERE id = ? AND project_id = ?',
    [nextBody, nextResolved, now, commentId, projectId],
  );

  const row = await queryOne<Record<string, unknown>>(
    `SELECT c.*, u.name AS author_name, u.email AS author_email, u.avatar_color AS author_avatar_color
     FROM comments c
     JOIN users u ON u.id = c.author_id
     WHERE c.id = ?`,
    [commentId],
  );
  res.json({ comment: row ? mapCommentRow(row) : null });
});

commentsRouter.delete('/:commentId', requireProjectRole('COMMENTER'), async (req, res) => {
  const { projectId, commentId } = req.params as Record<string, string>;
  const existing = await queryOne<{ author_id: string }>(
    'SELECT author_id FROM comments WHERE id = ? AND project_id = ?',
    [commentId, projectId],
  );
  if (!existing) {
    res.status(404).json({ error: '댓글을 찾을 수 없습니다.' });
    return;
  }
  if (existing.author_id !== req.user!.id && req.projectRole !== 'OWNER') {
    res.status(403).json({ error: '본인이 작성한 댓글만 삭제할 수 있습니다.' });
    return;
  }

  await execute('DELETE FROM comments WHERE parent_id = ? AND project_id = ?', [commentId, projectId]);
  await execute('DELETE FROM comments WHERE id = ? AND project_id = ?', [commentId, projectId]);
  res.json({ ok: true });
});
