import { Link } from 'react-router';
import { formatDate, STATUSES } from '../projects/project.js';
import Badge from './Badge.jsx';
import ProgressBar from './ProgressBar.jsx';

export default function ProjectCard({ project, onDelete }) {
  const status = STATUSES.find((s) => s.value === project.status);

  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 font-semibold wrap-anywhere text-slate-900">
          <Link to={`/projects/${project.id}`} className="hover:underline">
            {project.name}
          </Link>
        </h2>
        <Badge tone={project.status}>{status.label}</Badge>
      </div>
      {project.description && (
        <p className="mt-2 line-clamp-3 text-sm wrap-anywhere text-slate-600">{project.description}</p>
      )}
      <div className="mt-auto pt-3">
        {project.tasks.total ? (
          <ProgressBar
            label="Tasks done"
            name={`Tasks done in ${project.name}`}
            value={project.tasks.done}
            max={project.tasks.total}
            color="bg-emerald-600"
          />
        ) : (
          <p className="text-xs text-slate-500">No tasks yet</p>
        )}
      </div>
      <p className="pt-2 text-xs text-slate-500">
        {project.dueDate ? `Due ${formatDate(project.dueDate)}` : 'No due date'}
      </p>
      <div className="mt-3 flex gap-4 text-sm font-medium">
        <Link
          to={`/projects/${project.id}/edit`}
          aria-label={`Edit ${project.name}`}
          className="text-slate-900 underline"
        >
          Edit
        </Link>
        <button
          type="button"
          onClick={() => onDelete(project)}
          aria-label={`Delete ${project.name}`}
          className="text-red-700 underline"
        >
          Delete
        </button>
      </div>
    </li>
  );
}
