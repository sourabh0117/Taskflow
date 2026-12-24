import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import { secondaryButton } from './styles.js';

const navClass = ({ isActive }) =>
  `text-sm font-medium ${isActive ? 'text-slate-900 underline underline-offset-4' : 'text-slate-500 hover:text-slate-900'}`;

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
          <div className="flex items-center gap-4">
            <Link to="/projects" className="text-lg font-semibold text-slate-900">
              TaskFlow
            </Link>
            <nav className="flex gap-3">
              <NavLink to="/projects" className={navClass}>
                Projects
              </NavLink>
              <NavLink to="/tasks" className={navClass}>
                Tasks
              </NavLink>
            </nav>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden truncate text-sm text-slate-500 sm:inline">{user.name}</span>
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
