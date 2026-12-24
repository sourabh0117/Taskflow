import { HttpError } from '../utils/http-error.js';

function parse(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const errors = {};
  for (const issue of result.error.issues) {
    errors[issue.path[0] ?? 'body'] ??= issue.message;
  }
  throw new HttpError(400, 'Validation failed', errors);
}

/** Replaces req.body with the parsed data; unknown fields are dropped. */
export const validateBody = (schema) => (req, res, next) => {
  // Express 5 leaves req.body undefined when no JSON body was sent.
  req.body = parse(schema, req.body ?? {});
  next();
};

/** req.query is read-only in Express 5, so the parsed result goes in res.locals.query. */
export const validateQuery = (schema) => (req, res, next) => {
  res.locals.query = parse(schema, req.query);
  next();
};

export const validateParams = (schema) => (req, res, next) => {
  parse(schema, req.params);
  next();
};
