import { execSql } from './db.js';
import { isPostgres } from './env.js';

export async function ensureSchema(): Promise<void> {
  const bytesType = isPostgres ? 'BYTEA' : 'BLOB';
  const boolType = isPostgres ? 'BOOLEAN' : 'INTEGER';

  await execSql(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#2563eb',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      period_start INTEGER NOT NULL DEFAULT 2026,
      period_end INTEGER NOT NULL DEFAULT 2030,
      years INTEGER NOT NULL DEFAULT 5,
      yjs_state ${bytesType},
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_members (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      UNIQUE (project_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS research_topics (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#2563eb',
      owner_ids TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS data_type_configs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      type_key TEXT NOT NULL,
      label TEXT NOT NULL,
      color TEXT NOT NULL,
      icon TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      is_default ${boolType} NOT NULL DEFAULT ${isPostgres ? 'FALSE' : '0'},
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (project_id, type_key)
    );

    CREATE TABLE IF NOT EXISTS flow_nodes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      data_type_key TEXT,
      name TEXT NOT NULL,
      topic_id TEXT,
      owner_ids TEXT NOT NULL DEFAULT '[]',
      year_start INTEGER NOT NULL DEFAULT 1,
      year_end INTEGER NOT NULL DEFAULT 5,
      status TEXT NOT NULL DEFAULT 'PLAN',
      security_level TEXT NOT NULL DEFAULT 'INTERNAL',
      description TEXT NOT NULL DEFAULT '',
      data_scale TEXT NOT NULL DEFAULT '',
      data_format TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      attrs TEXT NOT NULL DEFAULT '{}',
      pos_x DOUBLE PRECISION NOT NULL DEFAULT 0,
      pos_y DOUBLE PRECISION NOT NULL DEFAULT 0,
      width DOUBLE PRECISION,
      height DOUBLE PRECISION,
      parent_id TEXT
    );

    CREATE TABLE IF NOT EXISTS flow_edges (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      source_id TEXT NOT NULL,
      target_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      frequency TEXT NOT NULL DEFAULT 'ONCE',
      year_start INTEGER NOT NULL DEFAULT 1,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      parent_id TEXT,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      mentions TEXT NOT NULL DEFAULT '[]',
      resolved ${boolType} NOT NULL DEFAULT ${isPostgres ? 'FALSE' : '0'},
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      doc_state ${bytesType} NOT NULL,
      summary_json TEXT NOT NULL,
      created_by_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );
  `);
}
