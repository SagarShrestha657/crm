import { createApp } from './app';
import { env } from './config/env';
import { pool } from './db';
import { startSessionCleanupJob } from './jobs/sessionCleanup.job';

const app = createApp();
let stopCleanupJob: (() => void) | null = null;

const server = app.listen(env.PORT, () => {
  console.log(`🚀 Operations CRM API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(`   Allowed CORS origins: ${env.FRONTEND_ORIGINS.join(', ')}`);
  stopCleanupJob = startSessionCleanupJob();
});

function shutdown(signal: string) {
  console.log(`\n${signal} received — closing server gracefully...`);
  stopCleanupJob?.();
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
