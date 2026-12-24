import { Link, useLocation } from 'react-router';
import { formatDate } from '../projects/project.js';
import { isOverdue, PRIORITIES, TASK_STATUSES } from '../tasks/task.js';
import Badge from './Badge.jsx';
import { inputClass } from './styles.js';

/** `drag` holds draggable props for the board. Without `onDelete` there is no Delete button. */
export default function TaskCard({
  task,
  today,
  showProject,
  busy,
  error,
  drag,
  onStatus,
  onDelete,
}) {
  const { pathname } = useLocation();
  const priority = PRIORITIES.find((p) => p.value === task.priority);

  return (
    <li
      {...drag}
      className={`flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${drag?.draggable ? 'cursor-grab' : ''}`}
    >
      <h3
        className={`font-semibold wrap-anywhere ${task.status === 'done' ? 'text-slate-500 line-through' : 'text-slate-900'}`}
      >
        {task.title}
      </h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <Badge tone={task.priority}>{priority.label} priority</Badge>
        {isOverdue(task, today) && <Badge tone="overdue">Overdue</Badge>}
      </div>
      {showProject && task.project && (
        <p className="mt-2 text-sm wrap-anywhere text-slate-500">
          in{' '}
          <Link to={`/projects/${task.project.id}`} className="underline">
            {task.project.name}
          </Link>
        </p>
      )}
      {task.description && (
        <p className="mt-2 line-clamp-3 text-sm wrap-anywhere text-slate-600">{task.description}</p>
      )}
      <p className="mt-auto pt-3 text-xs text-slate-500">
        {task.dueDate ? `Due ${formatDate(task.dueDate)}` : 'No due date'}
      </p>
      <select
        id={`status-${task.id}`}
        aria-label={`Status of ${task.title}`}
        value={task.status}
        disabled={busy}
        onChange={(e) => onStatus(task, e.target.value)}
        className={inputClass}
      >
        {TASK_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-3 flex gap-4 text-sm font-medium">
        <Link
          to={`/tasks/${task.id}/edit`}
          state={{ from: pathname }}
          aria-label={`Edit ${task.title}`}
          className="text-slate-900 underline"
        >
          Edit
        </Link>
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label={`Delete ${task.title}`}
            className="text-red-700 underline"
          >
            Delete
          </button>
        )}
      </div>
    </li>
  );
}
