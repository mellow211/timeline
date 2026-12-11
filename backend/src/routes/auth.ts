import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { AVATAR_COLORS } from '@timeline/shared';
import { execute, queryOne } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (!name || !email || !password || String(password).length < 4) {
    res.status(400).json({ error: '이름, 이메일, 비밀번호(4자 이상)를 입력해 주세요.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await queryOne('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing) {
    res.status(409).json({ error: '이미 가입된 이메일입니다.' });
    return;
  }

  const id = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(String(password), 10);
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const now = new Date().toISOString();

  await execute(
    'INSERT INTO users (id, name, email, password_hash, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, String(name).trim(), normalizedEmail, passwordHash, avatarColor, now],
  );

  const token = signToken({ userId: id, email: normalizedEmail });
  res.status(201).json({
    token,
    user: { id, name: String(name).trim(), email: normalizedEmail, avatarColor },
  });
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: '이메일과 비밀번호를 입력해 주세요.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const row = await queryOne<{
    id: string;
    name: string;
    email: string;
    password_hash: string;
    avatar_color: string;
  }>('SELECT id, name, email, password_hash, avatar_color FROM users WHERE email = ?', [
    normalizedEmail,
  ]);

  if (!row) {
    res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });
    return;
  }

  const ok = await bcrypt.compare(String(password), row.password_hash);
  if (!ok) {
    res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });
    return;
  }

  const token = signToken({ userId: row.id, email: row.email });
  res.json({
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      avatarColor: row.avatar_color,
    },
  });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

authRouter.post('/guest', async (_req, res) => {
  const row = await queryOne<{
    id: string;
    name: string;
    email: string;
    avatar_color: string;
  }>(
    `SELECT id, name, email, avatar_color FROM users
     WHERE id = ? OR email = ?
     ORDER BY created_at ASC
     LIMIT 1`,
    ['user-m-01', 'member01@research.kr'],
  );

  if (!row) {
    res.status(404).json({ error: '기본 사용자를 찾을 수 없습니다.' });
    return;
  }

  const token = signToken({ userId: row.id, email: row.email });
  res.json({
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      avatarColor: row.avatar_color,
    },
  });
});
