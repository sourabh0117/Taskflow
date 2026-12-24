import { HttpError } from '../utils/http-error.js';

/** Replaces req.body with the parsed data; unknown fields are dropped. */
export const validateBody = (schema) => (req, res, next) => {
  // Express 5 leaves req.body undefined when no JSON body was sent.
  const result = schema.safeParse(req.body ?? {});

  if (!result.success) {
    const errors = {};
    for (const issue of result.error.issues) {
      errors[issue.path[0] ?? 'body'] ??= issue.message;
    }
    return next(new HttpError(400, 'Validation failed', errors));
  }

  req.body = result.data;
  next();
};
