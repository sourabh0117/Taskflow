import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/error.middleware.js';

/**
 * Builds the Express app without connecting to a database or opening a port,
 * so tests can import it directly.
 */
export function createApp({ logging = false, auth } = {}) {
  const app = express();
  app.locals.auth = auth; // { jwtSecret, ttlSeconds, secureCookie }

  app.use(helmet());
  if (logging) app.use(morgan('dev'));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
