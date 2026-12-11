import http from 'node:http';
import cors from 'cors';
import express from 'express';
import { env, isPostgres } from './env.js';
import { initDatabase } from './db.js';
import { ensureSchema } from './schema.js';
import { runSeedIfNeeded } from './seed.js';
import { attachYjsWebSocketServer } from './ws/yjsServer.js';
import { authRouter } from './routes/auth.js';
import { projectsRouter } from './routes/projects.js';
import { dataTypesRouter } from './routes/dataTypes.js';
import { commentsRouter } from './routes/comments.js';
import { snapshotsRouter } from './routes/snapshots.js';
import { exportRouter } from './routes/export.js';
import { aiRouter } from './routes/ai.js';

const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.corsOrigin === '*' || env.corsOrigin.split(',').includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    db: isPostgres ? 'postgresql' : 'sqlite',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/projects/:projectId/data-types', dataTypesRouter);
app.use('/api/projects/:projectId/comments', commentsRouter);
app.use('/api/projects/:projectId/snapshots', snapshotsRouter);
app.use('/api/projects/:projectId/export', exportRouter);
app.use('/api/projects/:projectId/ai-edit', aiRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: '서버 내부 오류가 발생했습니다.' });
});

async function main() {
  await initDatabase();
  await ensureSchema();
  await runSeedIfNeeded(false);

  const server = http.createServer(app);
  attachYjsWebSocketServer(server);

  server.listen(env.port, () => {
    console.log(
      `[Backend] Listening on http://localhost:${env.port} (DB: ${isPostgres ? 'PostgreSQL' : 'SQLite'}, Yjs WS: /ws/:projectId)`,
    );
  });
}

main().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
