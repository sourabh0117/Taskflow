import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../utils/http-error.js';

/**
 * Per-IP limiters for the password endpoints. Each call has its own in-memory counters, which
 * reset on restart and are not shared between server instances.
 */
export function createAuthLimiters({
  windowMs = 15 * 60 * 1000,
  loginLimit = 10,
  registerWindowMs = 60 * 60 * 1000,
  registerLimit = 20,
} = {}) {
  const limiter = (options, action) =>
    rateLimit({
      ...options,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      // Goes through the central error handler, so the JSON shape matches other errors.
      handler: (req, res, next) => {
        const minutes = Math.ceil(options.windowMs / 60_000);
        next(new HttpError(429, `Too many ${action} attempts. Try again in ${minutes} minutes.`));
      },
    });

  return {
    // Only failures count, so normal sign-ins never use up the allowance.
    login: limiter({ windowMs, limit: loginLimit, skipSuccessfulRequests: true }, 'login'),
    register: limiter({ windowMs: registerWindowMs, limit: registerLimit }, 'registration'),
  };
}
