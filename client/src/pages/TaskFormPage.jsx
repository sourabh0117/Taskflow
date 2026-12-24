import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNotify } from '../notify/NotifyContext.js';
import Field from '../components/Field.jsx';
import LoadError from '../components/LoadError.jsx';
import { inputClass, primaryButton, secondaryButton } from '../components/styles.js';
import { useResource } from '../hooks/useResource.js';
import { emptyTaskForm, PRIORITIES, TASK_STATUSES, toTaskForm } from '../tasks/task.js';
import { toPayload } from '../projects/project.js';

/** Create (/tasks/new, optionally ?project=) and edit (/tasks/:id/edit). */
export default function TaskFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { state } = useLocation();
  const { request } = useAuth();
  const navigate = useNavigate();
  const notify = useNotify();
  useDocumentTitle(id ? 'Edit task' : 'New task');
  const projects = useResource('/projects?sort=name');
  const existing = useResource(id ? `/tasks/${id}` : null);
  const [edits, setEdits] = useState({}); // only what the user has changed
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);

  const backTo = state?.from ?? '/tasks';
  const loadError = existing.error ?? projects.error;

  if (loadError) {
    return (
      <LoadError
        error={loadError}
        notFound="Task not found"
        onRetry={() => {
          existing.reload();
          projects.reload();
        }}
        backTo={backTo}
        backLabel="Go back"
      />
    );
  }

  if (!projects.data || (id && !existing.data)) {
    return (
      <p role="status" className="text-center text-sm text-slate-500">
        Loading…
      </p>
    );
  }

  const list = projects.data.projects;

  if (!list.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
        <p className="mb-4 text-sm text-slate-600">
          Tasks belong to a project. Create a project first.
        </p>
        <Link to="/projects/new" className={primaryButton}>
          New project
        </Link>
      </div>
    );
  }

  // Preselect from ?project= only if it is one of the user's projects.
  const requested = list.find((p) => p.id === searchParams.get('project'));
  const initial = id
    ? toTaskForm(existing.data.task)
    : { ...emptyTaskForm, project: requested?.id ?? '' };
  const form = { ...initial, ...edits };
  const set = (name, value) => setEdits((e) => ({ ...e, [name]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaveError(null);
    setSaving(true);
    try {
      await request(id ? `/tasks/${id}` : '/tasks', {
        method: id ? 'PATCH' : 'POST',
        body: toPayload(form),
      });
      notify(id ? 'Task saved' : 'Task created');
      navigate(backTo);
    } catch (error) {
      setSaveError(error);
      setSaving(false);
    }
  };

  const errors = saveError?.errors ?? {};
  const bind = (name) => ({
    id: name,
    name,
    value: form[name],
    onChange: (e) => set(name, e.target.value),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
    className: inputClass,
  });

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold text-slate-900">{id ? 'Edit task' : 'New task'}</h1>
      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        {saveError && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {saveError.message}
          </p>
        )}
        <Field id="title" label="Title" error={errors.title}>
          <input type="text" maxLength={150} {...bind('title')} />
        </Field>
        <Field id="project" label="Project" error={errors.project}>
          <select {...bind('project')}>
            <option value="">Choose a project</option>
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="description" label="Description (optional)" error={errors.description}>
          <textarea rows={4} maxLength={1000} {...bind('description')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="status" label="Status" error={errors.status}>
            <select {...bind('status')}>
              {TASK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="priority" label="Priority" error={errors.priority}>
            <select {...bind('priority')}>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="dueDate" label="Due date" error={errors.dueDate}>
            <input type="date" {...bind('dueDate')} />
            {form.dueDate && (
              <button
                type="button"
                onClick={() => set('dueDate', '')}
                className="mt-1 text-sm text-slate-600 underline"
              >
                Clear date
              </button>
            )}
          </Field>
        </div>
        <div className="flex justify-end gap-3">
          <Link to={backTo} className={secondaryButton}>
            Cancel
          </Link>
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? 'Saving…' : id ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </div>
  );
}
