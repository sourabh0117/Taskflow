export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors; // per-field validation messages, if any
  }
}

/** fetch wrapper: JSON in/out, sends cookies, throws ApiError on any failure. */
export async function apiRequest(path, { body, headers, ...options } = {}) {
  let response;

  try {
    response = await fetch(`/api${path}`, {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the server', 0);
  }

  // A proxy or crash can return HTML or an empty body instead of JSON.
  const data = await response.json().catch((error) => {
    // A cancelled request is not a bad response; let the caller ignore it.
    if (error.name === 'AbortError') throw error;
    return null;
  });

  if (!response.ok) {
    // A 5xx without a message usually means a proxy answered for a server that is down.
    const fallback =
      response.status >= 500
        ? 'The server is not responding. Please try again.'
        : `Request failed (${response.status})`;
    const message = data?.message ?? fallback;
    throw new ApiError(message, response.status, data?.errors);
  }
  if (data === null) throw new ApiError('Invalid server response', response.status);

  return data;
}
