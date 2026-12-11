import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-research-flow-2026',
  databaseUrl: process.env.DATABASE_URL || '',
  sqlitePath: process.env.SQLITE_PATH || path.resolve(process.cwd(), 'data/timeline_data.sqlite'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};

export const isPostgres = /^postgres(ql)?:\/\//i.test(env.databaseUrl);
