import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { ProjectRole, UserSummary } from '@timeline/shared';
import { env } from '../env.js';
import { queryOne } from '../db.js';

export interface AuthPayload {
  userId: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserSummary;
      projectRole?: ProjectRole;
    }
  }
}

const ROLE_WEIGHT: Record<ProjectRole, number> = {
  VIEWER: 1,
  COMMENTER: 2,
  EDITOR: 3,
  OWNER: 4,
};

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, env.jwtSecret) as AuthPayload;
  } catch {
    return null;
  }
}

export async function getUserById(userId: string): Promise<UserSummary | null> {
  const row = await queryOne<{
    id: string;
    name: string;
    email: string;
    avatar_color: string;
  }>('SELECT id, name, email, avatar_color FROM users WHERE id = ?', [userId]);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarColor: row.avatar_color,
  };
}

export async function getProjectRole(projectId: string, userId: string): Promise<ProjectRole | null> {
  const row = await queryOne<{ role: ProjectRole }>(
    'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, userId],
  );
  return row?.role ?? null;
}

export function hasRole(current: ProjectRole | null | undefined, minRole: ProjectRole): boolean {
  if (!current) return false;
  return ROLE_WEIGHT[current] >= ROLE_WEIGHT[minRole];
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: '로그인이 필요합니다.' });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: '유효하지 않거나 만료된 토큰입니다.' });
    return;
  }

  const user = await getUserById(payload.userId);
  if (!user) {
    res.status(401).json({ error: '사용자를 찾을 수 없습니다.' });
    return;
  }

  req.user = user;
  next();
}

export function requireProjectRole(minRole: ProjectRole) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const rawProjectId = req.params.projectId;
    const projectId = Array.isArray(rawProjectId) ? rawProjectId[0] : rawProjectId;
    if (!req.user || !projectId) {
      res.status(401).json({ error: '인증 정보가 없습니다.' });
      return;
    }

    const role = await getProjectRole(projectId, req.user.id);
    if (!role) {
      res.status(403).json({ error: '이 프로젝트에 접근 권한이 없습니다.' });
      return;
    }
    if (!hasRole(role, minRole)) {
      res.status(403).json({ error: '이 작업을 수행할 권한이 없습니다.' });
      return;
    }

    req.projectRole = role;
    next();
  };
}
