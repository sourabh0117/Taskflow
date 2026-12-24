import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import NotifyProvider from '../notify/NotifyProvider.jsx';
import { secondaryButton } from './styles.js';

const LINKS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/projects', label: 'Projects' },
  { to: '/tasks', label: 'Tasks' },
  { to: '/board', label: 'Board' },
];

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
      <a
        href="#content"
        className="sr-only rounded-lg bg-slate-900 px-3 py-2 text-sm text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-200 bg-white">
        {/* On phones the navigation wraps onto its own row. */}
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link to="/" className="text-lg font-semibold text-slate-900">
            TaskFlow
          </Link>
          <nav aria-label="Main" className="order-last flex w-full gap-4 sm:order-none sm:w-auto">
            {LINKS.map(({ label, ...link }) => (
              <NavLink key={link.to} {...link} className={navClass}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <span className="hidden max-w-48 truncate text-sm text-slate-500 sm:inline">
              {user.name}
            </span>
            <button type="button" onClick={handleLogout} className={`shrink-0 ${secondaryButton}`}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-6">
        {error && (
          <p role="alert" className="mb-4 text-sm text-red-700">
            Could not sign out: {error}
          </p>
        )}
        <NotifyProvider>
          <Outlet />
        </NotifyProvider>
      </main>
    </div>
  );
}
