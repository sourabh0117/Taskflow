import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes/index.js';
import { serveClient } from './middleware/client.middleware.js';
import { errorHandler, notFound } from './middleware/error.middleware.js';
import { createAuthLimiters } from './middleware/rate-limit.middleware.js';

/**
 * Builds the Express app without connecting to a database or opening a port,
 * so tests can import it directly.
 */
export function createApp({ logging = false, auth, rateLimits, trustProxy = 0, clientDir } = {}) {
  const app = express();
  app.locals.auth = auth; // { jwtSecret, ttlSeconds, secureCookie }
  // Number of reverse proxies in front, so req.ip is the real client. 0 ignores X-Forwarded-For.
  if (trustProxy) app.set('trust proxy', trustProxy);

  app.use(helmet());
  if (logging) app.use(morgan('dev'));
  // Before body parsing, so a flood is rejected as cheaply as possible.
  if (rateLimits) {
    const limiters = createAuthLimiters(rateLimits);
    app.post('/api/auth/login', limiters.login);
    app.post('/api/auth/register', limiters.register);
  }
  // The largest legitimate body is a few kilobytes.
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  app.use('/api', routes);
  app.use('/api', notFound); // unknown API paths stay JSON, never index.html
  if (clientDir) app.use(serveClient(clientDir));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
