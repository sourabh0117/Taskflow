import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import { redirectTarget } from '../auth/session.js';
import Card from './Card.jsx';

function SessionPending() {
  const { status, retry } = useAuth();

  if (status === 'loading') {
    return (
      <Card title="TaskFlow">
        <p role="status" className="mt-4 text-sm text-slate-500">
          Checking your session…
        </p>
      </Card>
    );
  }

  return (
    <Card title="TaskFlow">
      <p role="alert" className="mt-4 text-sm text-red-700">
        Could not reach the server.
      </p>
      <button
        type="button"
        onClick={retry}
        className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
      >
        Retry
      </button>
    </Card>
  );
}

// These guards are for navigation only. The API enforces access itself.
export function ProtectedRoute() {
  const { status, signedOut } = useAuth();
  const location = useLocation();

  if (status === 'authenticated') return <Outlet />;
  if (status === 'guest') {
    // Remember the page after an expired session, but not after "Sign out".
    return <Navigate to="/login" replace state={signedOut ? null : { from: location }} />;
  }
  return <SessionPending />;
}

export function GuestRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'guest') return <Outlet />;
  if (status === 'authenticated') {
    return <Navigate to={redirectTarget(location.state)} replace />;
  }
  return <SessionPending />;
}
