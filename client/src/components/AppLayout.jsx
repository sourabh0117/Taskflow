import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import { secondaryButton } from './styles.js';

/** Header and page container for signed-in pages. */
export default function AppLayout() {
  const { user, logout } = useAuth();
  const [error, setError] = useState('');

  const handleLogout = () => {
    setError('');
    logout().catch((err) => setError(err.message));
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/projects" className="text-lg font-semibold text-slate-900">
            TaskFlow
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            <span className="truncate text-sm text-slate-500">{user.name}</span>
            <button type="button" onClick={handleLogout} className={`shrink-0 ${secondaryButton}`}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        {error && (
          <p role="alert" className="mb-4 text-sm text-red-700">
            Could not sign out: {error}
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}
