import { Link, useParams } from 'react-router';
import Badge from '../components/Badge.jsx';
import LoadError from '../components/LoadError.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { secondaryButton } from '../components/styles.js';
import TaskList from '../components/TaskList.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useResource } from '../hooks/useResource.js';
import { formatDate, STATUSES } from '../projects/project.js';

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { data, error, reload } = useResource(`/projects/${id}`);
  useDocumentTitle(data?.project.name ?? 'Project');

  if (error) {
    return (
      <LoadError
        error={error}
        notFound="Project not found"
        onRetry={reload}
        backTo="/projects"
        backLabel="Back to projects"
      />
    );
  }

  // Also covers the moment after navigating to a different project.
  if (data?.project.id !== id) {
    return (
      <p role="status" className="text-center text-sm text-slate-500">
        Loading project…
      </p>
    );
  }

  const { project } = data;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <Link to="/projects" className="text-sm text-slate-500 underline">
          ← All projects
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 text-2xl font-semibold wrap-anywhere text-slate-900">
            {project.name}
          </h1>
          <Link to={`/projects/${id}/edit`} className={secondaryButton}>
            Edit project
          </Link>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Badge tone={project.status}>
            {STATUSES.find((s) => s.value === project.status).label}
          </Badge>
          <span className="text-xs text-slate-500">
            {project.dueDate ? `Due ${formatDate(project.dueDate)}` : 'No due date'}
          </span>
        </div>
        {project.tasks.total > 0 && (
          <div className="mt-3">
            <ProgressBar
              label="Tasks done"
              value={project.tasks.done}
              max={project.tasks.total}
              color="bg-emerald-600"
            />
          </div>
        )}
        {project.description && (
          <p className="mt-3 text-sm wrap-anywhere whitespace-pre-line text-slate-600">
            {project.description}
          </p>
        )}
      </div>

      <TaskList key={id} projectId={id} title="Tasks" onChange={reload} />
    </div>
  );
}
