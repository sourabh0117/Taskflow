import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { AuthContext } from './AuthContext.js';
import { createAuthorizedRequest, loadSession } from './session.js';

const LOADING = { status: 'loading', user: null };
const GUEST = { status: 'guest', user: null };

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(LOADING);
  const [attempt, setAttempt] = useState(0);

  // The cookie is httpOnly, so only the server can say whether we are signed in.
  useEffect(() => {
    const controller = new AbortController();

    loadSession(apiRequest, { signal: controller.signal })
      .then(setSession)
      .catch((error) => {
        if (error.name !== 'AbortError') throw error;
      });

    return () => controller.abort();
  }, [attempt]);

  const authenticate = async (path, body) => {
    const { user } = await apiRequest(path, { method: 'POST', body });
    setSession({ status: 'authenticated', user });
  };

  // Stable identity, so effects that depend on it do not re-run on every render.
  // Becoming a guest makes ProtectedRoute redirect to /login.
  const [request] = useState(() => createAuthorizedRequest(apiRequest, () => setSession(GUEST)));

  const value = {
    ...session,
    request, // use this for every protected API call
    login: (credentials) => authenticate('/auth/login', credentials),
    register: (details) => authenticate('/auth/register', details),
    logout: async () => {
      await apiRequest('/auth/logout', { method: 'POST' });
      setSession({ ...GUEST, signedOut: true });
    },
    retry: () => {
      setSession(LOADING);
      setAttempt((n) => n + 1);
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}
