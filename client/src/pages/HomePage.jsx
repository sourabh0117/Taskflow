import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.js';
import Card from '../components/Card.jsx';

// Placeholder until projects arrive in M2.
export default function HomePage() {
  const { user, logout } = useAuth();
  const [error, setError] = useState('');

  const handleLogout = () => {
    setError('');
    logout().catch((err) => setError(err.message));
  };

  return (
    <Card title={`Welcome, ${user.name}`} subtitle={user.email}>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          Could not sign out: {error}
        </p>
      )}
      <button
        type="button"
        onClick={handleLogout}
        className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
      >
        Sign out
      </button>
    </Card>
  );
}
