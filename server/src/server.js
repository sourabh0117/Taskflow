import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { loadEnv } from './config/env.js';
import { Project } from './models/project.model.js';
import { Task } from './models/task.model.js';
import { User } from './models/user.model.js';

// Strip credentials in case a driver message ever echoes the URI.
const redact = (text) => String(text).replace(/\/\/[^/\s]*@/g, '//***@');

async function start() {
  const env = loadEnv();

  await connectDB(env.MONGODB_URI);
  console.log('MongoDB connected');
  // Make sure indexes (notably the unique email) exist before accepting requests.
  await Promise.all([User.init(), Project.init(), Task.init()]);

  const app = createApp({
    logging: env.NODE_ENV === 'development',
    auth: {
      jwtSecret: env.JWT_SECRET,
      ttlSeconds: env.JWT_EXPIRES_IN_DAYS * 24 * 60 * 60,
      secureCookie: env.NODE_ENV === 'production',
    },
    rateLimits: {}, // default limits
    trustProxy: env.TRUST_PROXY,
    clientDir:
      env.NODE_ENV === 'production'
        ? fileURLToPath(new URL('../../client/dist', import.meta.url))
        : undefined,
  });

  // Express 5 passes listen errors (e.g. EADDRINUSE) to this callback.
  const server = app.listen(env.PORT, async (error) => {
    if (error) {
      console.error(`Could not listen on port ${env.PORT}: ${error.message}`);
      await disconnectDB();
      process.exit(1);
    }
    console.log(`API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    // Do not hang forever on open connections.
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error(`Startup failed: ${redact(error.message)}`);
  process.exit(1);
});
