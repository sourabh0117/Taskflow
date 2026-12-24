import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext.js';
import Select from '../components/Select.jsx';
import { primaryButton, secondaryButton } from '../components/styles.js';
import TaskCard from '../components/TaskCard.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useResource } from '../hooks/useResource.js';
import { useNotify } from '../notify/NotifyContext.js';
import { applyMoves, clearEntry, findMovable, groupByStatus } from '../tasks/board.js';
import { buildTaskQuery, DEFAULT_TASK_FILTERS, localToday } from '../tasks/task.js';

// Our own type, so dragged files and text from elsewhere are not accepted.
const DRAG_TYPE = 'application/x-taskflow-task';

function LoadFailed({ what, error, onRetry }) {
  return (
    <div role="alert" className="rounded-xl bg-red-50 p-6 text-center">
      <p className="text-sm text-red-700">
        Could not load {what}. {error.message}
      </p>
      <button type="button" onClick={onRetry} className={`mt-3 ${secondaryButton}`}>
        Retry
      </button>
    </div>
  );
}

const Loading = () => (
  <p role="status" className="text-center text-sm text-slate-500">
    Loading board…
  </p>
);

function Empty({ title, text, to, action }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
      <p className="font-medium text-slate-900">{title}</p>
      <p className="mt-1 mb-4 text-sm text-slate-500">{text}</p>
      <Link to={to} state={{ from: '/board' }} className={primaryButton}>
        {action}
      </Link>
    </div>
  );
}

export default function BoardPage() {
  useDocumentTitle('Board');
  const { request } = useAuth();
  const notify = useNotify();
  const [project, setProject] = useState('');
  const [pending, setPending] = useState({}); // id -> status being saved
  const [errors, setErrors] = useState({}); // id -> message of a failed move
  const [over, setOver] = useState(null); // status of the column under the dragged card
  const refocus = useRef(new Set()); // ids moved with the dropdown

  const today = localToday();
  const projects = useResource('/projects?sort=name');
  const tasks = useResource(
    `/tasks${buildTaskQuery({ ...DEFAULT_TASK_FILTERS, project }, today)}`,
    project,
  );
  const shown = applyMoves(tasks.data?.tasks ?? [], pending);
  // The cards on screen still belong to the previously selected project.
  const switching = tasks.loading && tasks.meta !== project;

  // A moved card is re-created in its new column, which drops keyboard focus.
  useEffect(() => {
    for (const id of refocus.current) {
      if (Object.hasOwn(pending, id)) continue;
      refocus.current.delete(id);
      if (document.activeElement === document.body) {
        document.getElementById(`status-${id}`)?.focus();
      }
    }
  }, [pending]);

  const moveTask = async (id, status) => {
    const task = findMovable(shown, id, status);
    if (!task || Object.hasOwn(pending, id)) return;

    setErrors((e) => clearEntry(e, id));
    setPending((p) => ({ ...p, [id]: status }));
    try {
      const response = await request(`/tasks/${id}`, { method: 'PATCH', body: { status } });
      tasks.mutate((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? response.task : t)) }));
      tasks.reload();
      notify('Status updated');
    } catch (err) {
      setErrors((e) => ({ ...e, [id]: `Could not move “${task.title}”. ${err.message}` }));
    }
    // Removing the pending entry is also what moves a failed card back.
    setPending((p) => clearEntry(p, id));
  };

  const changeStatus = (task, status) => {
    refocus.current.add(task.id);
    moveTask(task.id, status);
  };

  const dragProps = (task) => ({
    draggable: !Object.hasOwn(pending, task.id),
    onDragStart: (e) => {
      e.dataTransfer.setData(DRAG_TYPE, task.id);
      e.dataTransfer.effectAllowed = 'move';
    },
    onDragEnd: () => setOver(null),
  });

  const dropProps = (status) => ({
    onDragOver: (e) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault(); // allows the drop
      setOver(status);
    },
    onDragLeave: (e) => {
      // Also fires when moving between the column's own children.
      if (!e.currentTarget.contains(e.relatedTarget)) setOver(null);
    },
    onDrop: (e) => {
      e.preventDefault();
      setOver(null);
      moveTask(e.dataTransfer.getData(DRAG_TYPE), status);
    },
  });

  if (projects.error) {
    return <LoadFailed what="projects" error={projects.error} onRetry={projects.reload} />;
  }
  if (!projects.data) return <Loading />;
  if (!projects.data.projects.length) {
    return (
      <Empty
        title="No tasks yet"
        text="Tasks belong to a project. Create a project first."
        to="/projects/new"
        action="New project"
      />
    );
  }

  const newTaskLink = project ? `/tasks/new?project=${project}` : '/tasks/new';

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Board</h1>
        <Link to={newTaskLink} state={{ from: '/board' }} className={primaryButton}>
          New task
        </Link>
      </div>

      <div className="mt-4 sm:max-w-xs">
        <Select
          id="board-project"
          label="Filter by project"
          all="All projects"
          value={project}
          onChange={(e) => setProject(e.target.value)}
          options={projects.data.projects.map((p) => ({ value: p.id, label: p.name }))}
        />
      </div>

      <div className="mt-6" aria-busy={tasks.loading}>
        {tasks.error ? (
          <LoadFailed what="tasks" error={tasks.error} onRetry={tasks.reload} />
        ) : !tasks.data || switching ? (
          <Loading />
        ) : !shown.length ? (
          <Empty
            title={project ? 'No tasks in this project' : 'No tasks yet'}
            text="Create the first task."
            to={newTaskLink}
            action="Create task"
          />
        ) : (
          <div className="grid items-stretch gap-4 md:grid-cols-3">
            {groupByStatus(shown).map((column) => (
              <section
                key={column.status}
                aria-labelledby={`column-${column.status}`}
                {...dropProps(column.status)}
                className={`min-w-0 rounded-xl p-3 ${over === column.status ? 'bg-slate-200 ring-2 ring-slate-400' : 'bg-slate-100'}`}
              >
                <h2
                  id={`column-${column.status}`}
                  className="flex items-center justify-between text-sm font-semibold text-slate-700"
                >
                  {column.label}
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs">
                    {column.tasks.length}
                  </span>
                </h2>
                {column.tasks.length ? (
                  <ul className="mt-3 grid gap-3">
                    {column.tasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        today={today}
                        showProject={!project}
                        busy={Object.hasOwn(pending, task.id)}
                        error={errors[task.id]}
                        drag={dragProps(task)}
                        onStatus={changeStatus}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="py-6 text-center text-sm text-slate-500">No tasks</p>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
