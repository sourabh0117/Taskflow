import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { AuthContext } from './AuthContext.js';
import { loadSession } from './session.js';

const LOADING = { status: 'loading', user: null };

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

  const value = {
    ...session,
    login: (credentials) => authenticate('/auth/login', credentials),
    register: (details) => authenticate('/auth/register', details),
    logout: async () => {
      await apiRequest('/auth/logout', { method: 'POST' });
      setSession({ status: 'guest', user: null });
    },
    retry: () => {
      setSession(LOADING);
      setAttempt((n) => n + 1);
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}
