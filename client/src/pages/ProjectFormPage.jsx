import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNotify } from '../notify/NotifyContext.js';
import Field from '../components/Field.jsx';
import LoadError from '../components/LoadError.jsx';
import { inputClass, primaryButton, secondaryButton } from '../components/styles.js';
import { emptyForm, STATUSES, toForm, toPayload } from '../projects/project.js';

/** Create (/projects/new) and edit (/projects/:id/edit). */
export default function ProjectFormPage() {
  const { id } = useParams();
  const { request } = useAuth();
  const navigate = useNavigate();
  const notify = useNotify();
  useDocumentTitle(id ? 'Edit project' : 'New project');
  const [form, setForm] = useState(id ? null : emptyForm); // null while loading
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();

    request(`/projects/${id}`, { signal: controller.signal })
      .then(({ project }) => setForm(toForm(project)))
      .catch((error) => {
        if (error.name !== 'AbortError') setLoadError(error);
      });

    return () => controller.abort();
  }, [id, request, attempt]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaveError(null);
    setSaving(true);
    try {
      await request(id ? `/projects/${id}` : '/projects', {
        method: id ? 'PATCH' : 'POST',
        body: toPayload(form),
      });
      notify(id ? 'Project saved' : 'Project created');
      navigate('/projects');
    } catch (error) {
      setSaveError(error);
      setSaving(false);
    }
  };

  const bind = (name) => ({
    id: name,
    name,
    value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
    'aria-invalid': Boolean(saveError?.errors?.[name]),
    'aria-describedby': saveError?.errors?.[name] ? `${name}-error` : undefined,
    className: inputClass,
  });

  if (loadError) {
    return (
      <LoadError
        error={loadError}
        notFound="Project not found"
        onRetry={() => {
          setLoadError(null);
          setAttempt((n) => n + 1);
        }}
        backTo="/projects"
        backLabel="Back to projects"
      />
    );
  }

  if (!form) {
    return (
      <p role="status" className="text-center text-sm text-slate-500">
        Loading project…
      </p>
    );
  }

  const errors = saveError?.errors ?? {};

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold text-slate-900">
        {id ? 'Edit project' : 'New project'}
      </h1>
      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        {saveError && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {saveError.message}
          </p>
        )}
        <Field id="name" label="Name" error={errors.name}>
          <input type="text" maxLength={100} {...bind('name')} />
        </Field>
        <Field id="description" label="Description (optional)" error={errors.description}>
          <textarea rows={4} maxLength={1000} {...bind('description')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="status" label="Status" error={errors.status}>
            <select {...bind('status')}>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="dueDate" label="Due date (optional)" error={errors.dueDate}>
            <input type="date" {...bind('dueDate')} />
            {form.dueDate && (
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, dueDate: '' }))}
                className="mt-1 text-sm text-slate-600 underline"
              >
                Clear date
              </button>
            )}
          </Field>
        </div>
        <div className="flex justify-end gap-3">
          <Link to="/projects" className={secondaryButton}>
            Cancel
          </Link>
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? 'Saving…' : id ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </div>
  );
}
