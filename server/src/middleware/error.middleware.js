export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.baseUrl}${req.path}`,
  });
}

// Express identifies error handlers by their four arguments.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status >= 400 && err.status < 600 ? err.status : 500;

  if (status >= 500) console.error(err);

  // Only messages marked safe (HttpError, body parser) are sent. Others may hold paths or internals.
  let message = status < 500 ? 'Request could not be processed' : 'Internal server error';
  if (err.type === 'entity.parse.failed') message = 'Malformed JSON in request body';
  else if (status === 404) message = err.expose && err.name === 'HttpError' ? err.message : 'Not found';
  else if (status < 500 && err.expose) message = err.message;

  const body = { success: false, message };
  if (status < 500 && err.errors) body.errors = err.errors;

  res.status(status).json(body);
}
