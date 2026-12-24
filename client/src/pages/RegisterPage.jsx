import { Link, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import AuthForm from '../components/AuthForm.jsx';

const FIELDS = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Password (at least 8 characters)',
    type: 'password',
    autoComplete: 'new-password',
  },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const { state } = useLocation();

  return (
    <AuthForm
      title="Create account"
      fields={FIELDS}
      submitLabel="Create account"
      onSubmit={register}
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" state={state} className="font-medium text-slate-900 underline">
            Sign in
          </Link>
        </>
      }
    />
  );
}
