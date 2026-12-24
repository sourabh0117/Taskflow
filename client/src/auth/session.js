/**
 * Asks the server who is signed in. Only a 401 means "signed out";
 * outages are reported separately so users are not bounced to the login page.
 */
export async function loadSession(request, options) {
  try {
    const { user } = await request('/auth/me', options);
    return { status: 'authenticated', user };
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    if (error.status === 401) return { status: 'guest', user: null };
    return { status: 'error', user: null };
  }
}

/** Where to go after signing in. */
export function redirectTarget(locationState) {
  const from = locationState?.from;
  if (!from?.pathname) return '/';
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
}
