import { env } from './config/env.js';
import { buildApp } from './app.js';
import { iniciarCronVencimientos } from './jobs/vencimientos.cron.js';
import { sql } from './db/index.js';
import { redis } from './lib/redis.js';

const app = await buildApp();
const cronTask = iniciarCronVencimientos();

const shutdown = async () => {
  cronTask.stop();
  await app.close();
  await sql.end();
  redis.disconnect();
  process.exit(0);
};

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

try {
  await app.listen({ port: env.PORT, host: env.HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
