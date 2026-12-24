import { Link } from 'react-router';
import { formatDate, STATUSES } from '../projects/project.js';

const BADGES = {
  planned: 'bg-amber-50 text-amber-700',
  active: 'bg-emerald-50 text-emerald-700',
  completed: 'bg-slate-100 text-slate-600',
};

export default function ProjectCard({ project, onDelete }) {
  const status = STATUSES.find((s) => s.value === project.status);

  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 font-semibold wrap-anywhere text-slate-900">{project.name}</h2>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${BADGES[project.status]}`}
        >
          {status.label}
        </span>
      </div>
      {project.description && (
        <p className="mt-2 line-clamp-3 text-sm wrap-anywhere text-slate-600">{project.description}</p>
      )}
      <p className="mt-auto pt-3 text-xs text-slate-500">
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
