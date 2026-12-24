import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import { useDebounced } from '../hooks/useDebounced.js';
import { useResource } from '../hooks/useResource.js';
import { useNotify } from '../notify/NotifyContext.js';
import {
  buildTaskQuery,
  DEFAULT_TASK_FILTERS,
  localToday,
  PRIORITIES,
  TASK_SORTS,
  TASK_STATUSES,
} from '../tasks/task.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import { inputClass, primaryButton, secondaryButton } from './styles.js';
import TaskCard from './TaskCard.jsx';

function Select({ id, label, value, onChange, all, options }) {
  return (
    <select id={id} aria-label={label} value={value} onChange={onChange} className={inputClass}>
      {all && <option value="">{all}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Filterable task list. With `projectId` it shows one project's tasks;
 * with `projects` it shows all tasks and offers a project filter.
 */
export default function TaskList({ projectId, projects, heading: Heading = 'h2', title, onChange }) {
  const { request } = useAuth();
  const { pathname, state } = useLocation();
  const notify = useNotify();
  // The dashboard can link here with filters preset.
  const [filters, setFilters] = useState(() => ({ ...DEFAULT_TASK_FILTERS, ...state?.filters }));
  const [saving, setSaving] = useState({}); // id -> true while a status change is in flight
  const [statusError, setStatusError] = useState(null); // { id, message }
  const [deletion, setDeletion] = useState(null); // { task, busy, error }

  const today = localToday();
  const search = useDebounced(filters.search);
  const effective = { ...filters, search, project: projectId ?? filters.project };
  const filtered = Boolean(
    search.trim() || filters.project || filters.status || filters.priority || filters.overdue,
  );
  const { loading, data, meta, error, reload, mutate } = useResource(
    `/tasks${buildTaskQuery(effective, today)}`,
    filtered,
  );
  const tasks = data?.tasks;

  const update = (name) => (e) => setFilters((f) => ({ ...f, [name]: e.target.value }));
  const newTaskLink = projectId ? `/tasks/new?project=${projectId}` : '/tasks/new';

  const changeStatus = async (task, status) => {
    setStatusError(null);
    setSaving((s) => ({ ...s, [task.id]: true }));
    try {
      const response = await request(`/tasks/${task.id}`, { method: 'PATCH', body: { status } });
      mutate((d) => ({ tasks: d.tasks.map((t) => (t.id === task.id ? response.task : t)) }));
      reload(); // it may no longer match the filters
      onChange?.();
      notify('Status updated');
    } catch (err) {
      setStatusError({ id: task.id, message: err.message });
    }
    setSaving((s) => ({ ...s, [task.id]: false }));
  };

  const confirmDelete = async () => {
    const { task } = deletion;
    setDeletion({ task, busy: true });
    try {
      await request(`/tasks/${task.id}`, { method: 'DELETE' });
    } catch (err) {
      // 404 means it is already gone, which is what was asked for.
      if (err.status !== 404) return setDeletion({ task, error: err.message });
    }
    setDeletion(null);
    mutate((d) => ({ tasks: d.tasks.filter((t) => t.id !== task.id) }));
    reload();
    onChange?.();
    notify('Task deleted');
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading className="text-2xl font-semibold text-slate-900">{title}</Heading>
        <Link to={newTaskLink} state={{ from: pathname }} className={primaryButton}>
          New task
        </Link>
      </div>

      <div className="mt-4 grid gap-x-3 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        <input
          type="search"
          id="search"
          aria-label="Search by title"
          placeholder="Search by title"
          maxLength={100}
          value={filters.search}
          onChange={update('search')}
          className={inputClass}
        />
        {projects && (
          <Select
            id="project"
            label="Filter by project"
            all="All projects"
            value={filters.project}
            onChange={update('project')}
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
        )}
        <Select
          id="status"
          label="Filter by status"
          all="All statuses"
          value={filters.status}
          onChange={update('status')}
          options={TASK_STATUSES}
        />
        <Select
          id="priority"
          label="Filter by priority"
          all="All priorities"
          value={filters.priority}
          onChange={update('priority')}
          options={PRIORITIES}
        />
        <Select
          id="sort"
          label="Sort by"
          value={filters.sort}
          onChange={update('sort')}
          options={TASK_SORTS}
        />
        <label className="flex items-center gap-2 py-2 text-sm text-slate-700">
          <input
            type="checkbox"
            id="overdue"
            checked={filters.overdue}
            onChange={(e) => setFilters((f) => ({ ...f, overdue: e.target.checked }))}
          />
          Overdue only
        </label>
      </div>

      <div className="mt-6" aria-busy={loading}>
        {error ? (
          <div role="alert" className="rounded-xl bg-red-50 p-6 text-center">
            <p className="text-sm text-red-700">Could not load tasks. {error.message}</p>
            <button type="button" onClick={reload} className={`mt-3 ${secondaryButton}`}>
              Retry
            </button>
          </div>
        ) : !tasks || (loading && !tasks.length) ? (
          <p role="status" className="text-center text-sm text-slate-500">
            Loading tasks…
          </p>
        ) : !tasks.length ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <p className="font-medium text-slate-900">{meta ? 'No matching tasks' : 'No tasks yet'}</p>
            <p className="mt-1 text-sm text-slate-500">
              {meta ? 'Try different filters.' : 'Create the first task.'}
            </p>
            {meta && (
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_TASK_FILTERS)}
                className={`mt-3 ${secondaryButton}`}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                today={today}
                showProject={!projectId}
                busy={Boolean(saving[task.id])}
                error={statusError?.id === task.id ? statusError.message : undefined}
                onStatus={changeStatus}
                onDelete={(t) => setDeletion({ task: t })}
              />
            ))}
          </ul>
        )}
      </div>

      {deletion && (
        <ConfirmDialog
          title="Delete task?"
          message={`“${deletion.task.title}” will be permanently deleted.`}
          error={deletion.error}
          busy={deletion.busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeletion(null)}
        />
      )}
    </section>
  );
}
