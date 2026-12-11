import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { env, isPostgres } from './env.js';

type QueryParam = string | number | boolean | null | Uint8Array | Buffer;

interface SqliteStatement {
  all: (...params: QueryParam[]) => Record<string, unknown>[];
  get: (...params: QueryParam[]) => Record<string, unknown> | undefined;
  run: (...params: QueryParam[]) => { changes: number };
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
}

let pgPool: Pool | null = null;
let sqliteDb: SqliteDatabase | null = null;

/**
 * Converts `?` placeholders to PostgreSQL `$1, $2, ...` placeholders.
 */
function toPgSql(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

export async function initDatabase(): Promise<void> {
  if (isPostgres) {
    pgPool = new Pool({ connectionString: env.databaseUrl });
    await pgPool.query('SELECT 1');
    return;
  }

  fs.mkdirSync(path.dirname(env.sqlitePath), { recursive: true });
  const sqliteModule = await import('node:sqlite');
  const db = new sqliteModule.DatabaseSync(env.sqlitePath) as unknown as SqliteDatabase;
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  sqliteDb = db;
}

export async function execSql(sql: string): Promise<void> {
  if (isPostgres) {
    await pgPool!.query(sql);
    return;
  }
  sqliteDb!.exec(sql);
}

export async function queryAll<T = Record<string, unknown>>(
  sql: string,
  params: QueryParam[] = [],
): Promise<T[]> {
  if (isPostgres) {
    const res = await pgPool!.query(toPgSql(sql), params);
    return res.rows as T[];
  }
  return sqliteDb!.prepare(sql).all(...params) as T[];
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: QueryParam[] = [],
): Promise<T | null> {
  if (isPostgres) {
    const res = await pgPool!.query(toPgSql(sql), params);
    return (res.rows[0] as T) ?? null;
  }
  const row = sqliteDb!.prepare(sql).get(...params);
  return (row as T) ?? null;
}

export async function execute(sql: string, params: QueryParam[] = []): Promise<void> {
  if (isPostgres) {
    await pgPool!.query(toPgSql(sql), params);
    return;
  }
  sqliteDb!.prepare(sql).run(...params);
}

export function asBytes(value: unknown): Uint8Array | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Uint8Array) return value;
  if (Buffer.isBuffer(value)) return new Uint8Array(value);
  return null;
}

export function asBool(value: unknown): boolean {
  return value === true || value === 1 || value === '1';
}

export function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

export async function closeDatabase(): Promise<void> {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  sqliteDb = null;
}
