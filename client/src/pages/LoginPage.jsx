import { Link, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import AuthForm from '../components/AuthForm.jsx';

const FIELDS = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { state } = useLocation();

  return (
    <AuthForm
      title="Sign in"
      fields={FIELDS}
      submitLabel="Sign in"
      onSubmit={login}
      footer={
        <>
          New here?{' '}
          <Link to="/register" state={state} className="font-medium text-slate-900 underline">
            Create an account
          </Link>
        </>
      }
    />
  );
}
