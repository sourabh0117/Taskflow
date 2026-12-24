import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import { inputClass, primaryButton, secondaryButton } from '../components/styles.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNotify } from '../notify/NotifyContext.js';
import { DEFAULT_FILTERS, SORTS, STATUSES } from '../projects/project.js';
import { useProjects } from '../projects/useProjects.js';

export default function ProjectsPage() {
  useDocumentTitle('Projects');
  const { request } = useAuth();
  const notify = useNotify();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const { loading, projects, error, filtered, reload } = useProjects(filters);
  const [deletion, setDeletion] = useState(null); // { project, busy, error }

  const update = (name) => (event) => setFilters((f) => ({ ...f, [name]: event.target.value }));

  const confirmDelete = async () => {
    const { project } = deletion;
    setDeletion({ project, busy: true });
    try {
      await request(`/projects/${project.id}`, { method: 'DELETE' });
    } catch (err) {
      // 404 means it is already gone, which is what was asked for.
      if (err.status !== 404) return setDeletion({ project, error: err.message });
    }
    setDeletion(null);
    reload();
    notify('Project deleted');
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Projects</h1>
        <Link to="/projects/new" className={primaryButton}>
          New project
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <input
          type="search"
          id="search"
          aria-label="Search by name"
          placeholder="Search by name"
          maxLength={100}
          value={filters.search}
          onChange={update('search')}
          className={inputClass}
        />
        <select
          id="status"
          aria-label="Filter by status"
          value={filters.status}
          onChange={update('status')}
          className={inputClass}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          id="sort"
          aria-label="Sort by"
          value={filters.sort}
          onChange={update('sort')}
          className={inputClass}
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6" aria-busy={loading}>
        {error ? (
          <div role="alert" className="rounded-xl bg-red-50 p-6 text-center">
            <p className="text-sm text-red-700">Could not load projects. {error.message}</p>
            <button type="button" onClick={reload} className={`mt-3 ${secondaryButton}`}>
              Retry
            </button>
          </div>
        ) : loading && !projects?.length ? (
          <p role="status" className="text-center text-sm text-slate-500">
            Loading projects…
          </p>
        ) : !projects.length ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <p className="font-medium text-slate-900">
              {filtered ? 'No matching projects' : 'No projects yet'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {filtered ? 'Try a different search or status.' : 'Create your first project.'}
            </p>
            {filtered && (
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className={`mt-3 ${secondaryButton}`}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onDelete={(p) => setDeletion({ project: p })}
              />
            ))}
          </ul>
        )}
      </div>

      {deletion && (
        <ConfirmDialog
          title="Delete project?"
          message={`“${deletion.project.name}” and all its tasks will be permanently deleted.`}
          error={deletion.error}
          busy={deletion.busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeletion(null)}
        />
      )}
    </>
  );
}
