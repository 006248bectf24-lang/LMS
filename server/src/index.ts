import { createApp } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { startEmailWorker } from './workers/emailWorker';

async function bootstrap() {
  await connectDB();
  startEmailWorker();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[Server] SimpleraLMS API running on http://localhost:${env.port}`);
    console.log(`[Swagger] API docs available at http://localhost:${env.port}/api/docs`);
  });
}

bootstrap().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
