import { useState } from 'react';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import Card from './Card.jsx';

/** Shared by the login and registration pages. The server does the validation. */
export default function AuthForm({ title, fields, submitLabel, onSubmit, footer }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, ''])));
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  useDocumentTitle(title);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  };

  return (
    <Card title={title} subtitle="TaskFlow">
      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error.message}
          </p>
        )}

        {fields.map(({ name, label, ...input }) => {
          const fieldError = error?.errors?.[name];
          return (
            <div key={name}>
              <label htmlFor={name} className="block text-sm font-medium text-slate-700">
                {label}
              </label>
              <input
                id={name}
                name={name}
                {...input}
                value={values[name]}
                onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? `${name}-error` : undefined}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 aria-invalid:border-red-500"
              />
              {fieldError && (
                <p id={`${name}-error`} className="mt-1 text-sm text-red-700">
                  {fieldError}
                </p>
              )}
            </div>
          );
        })}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {submitting ? 'Please wait…' : submitLabel}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">{footer}</p>
    </Card>
  );
}
