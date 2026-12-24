export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.path}`,
  });
}

// Express identifies error handlers by their four arguments.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status >= 400 && err.status < 600 ? err.status : 500;

  if (status >= 500) console.error(err);

  let message = 'Internal server error';
  if (err.type === 'entity.parse.failed') message = 'Malformed JSON in request body';
  else if (status < 500) message = err.message;

  const body = { success: false, message };
  if (status < 500 && err.errors) body.errors = err.errors;

  res.status(status).json(body);
}
