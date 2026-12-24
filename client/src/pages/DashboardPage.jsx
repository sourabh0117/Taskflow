import { Link } from 'react-router';
import Badge from '../components/Badge.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { primaryButton, secondaryButton } from '../components/styles.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useResource } from '../hooks/useResource.js';
import { formatDate, STATUSES } from '../projects/project.js';
import { isOverdue, localToday, PRIORITIES, TASK_STATUSES } from '../tasks/task.js';

const BAR_COLORS = {
  planned: 'bg-amber-500',
  active: 'bg-emerald-600',
  completed: 'bg-slate-500',
  todo: 'bg-slate-500',
  'in-progress': 'bg-amber-500',
  done: 'bg-emerald-600',
  low: 'bg-slate-500',
  medium: 'bg-amber-500',
  high: 'bg-red-600',
};

const panel = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm';

function StatCard({ label, value, to, state, alert }) {
  return (
    <li>
      <Link to={to} state={state} className={`block ${panel} hover:border-slate-400`}>
        <p className="text-sm text-slate-500">{label}</p>
        <p className={`mt-1 text-3xl font-semibold ${alert ? 'text-red-700' : 'text-slate-900'}`}>
          {value}
        </p>
      </Link>
    </li>
  );
}

function Breakdown({ title, options, counts, total }) {
  return (
    <section className={`${panel} space-y-3`}>
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {options.map(({ value, label }) => (
        <ProgressBar
          key={value}
          label={label}
          value={counts[value]}
          max={total}
          color={BAR_COLORS[value]}
          text={String(counts[value])}
        />
      ))}
    </section>
  );
}

function TaskSummaryList({ title, tasks, empty, today }) {
  return (
    <section className={panel}>
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {!tasks.length ? (
        <p className="mt-2 text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {tasks.map((task) => (
            <li key={task.id} className="py-2">
              <div className="flex items-start justify-between gap-3">
                <Link
                  to={`/tasks/${task.id}/edit`}
                  state={{ from: '/' }}
                  className="min-w-0 text-sm font-medium wrap-anywhere text-slate-900 hover:underline"
                >
                  {task.title}
                </Link>
                {isOverdue(task, today) && <Badge tone="overdue">Overdue</Badge>}
              </div>
              <p className="text-xs wrap-anywhere text-slate-500">
                {task.project && (
                  <>
                    <Link to={`/projects/${task.project.id}`} className="underline">
                      {task.project.name}
                    </Link>
                    {' · '}
                  </>
                )}
                {task.dueDate ? `Due ${formatDate(task.dueDate)}` : 'No due date'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function DashboardPage() {
  useDocumentTitle('Dashboard');
  const today = localToday();
  const { data, error, reload } = useResource(`/dashboard/stats?today=${today}`);

  if (error) {
    return (
      <div role="alert" className="rounded-xl bg-red-50 p-6 text-center">
        <p className="text-sm text-red-700">Could not load the dashboard. {error.message}</p>
        <button type="button" onClick={reload} className={`mt-3 ${secondaryButton}`}>
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <p role="status" className="text-center text-sm text-slate-500">
        Loading dashboard…
      </p>
    );
  }

  const { projects, tasks, upcoming, recent } = data.stats;

  if (!projects.total) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
        <h1 className="text-2xl font-semibold text-slate-900">Welcome to TaskFlow</h1>
        <p className="mx-auto mt-2 mb-5 max-w-sm text-sm text-slate-600">
          Create a project, add tasks to it, and your progress and deadlines will show up here.
        </p>
        <Link to="/projects/new" className={primaryButton}>
          Create your first project
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <div className="flex gap-3">
          <Link to="/projects" className={secondaryButton}>
            View projects
          </Link>
          <Link to="/tasks/new" state={{ from: '/' }} className={primaryButton}>
            New task
          </Link>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Projects" value={projects.total} to="/projects" />
        <StatCard label="Tasks" value={tasks.total} to="/tasks" />
        <StatCard
          label="Overdue"
          value={tasks.overdue}
          alert={tasks.overdue > 0}
          to="/tasks"
          state={{ filters: { overdue: true } }}
        />
        <StatCard label="Completion rate" value={`${tasks.completionRate}%`} to="/tasks" />
      </ul>

      <div className="grid gap-4 lg:grid-cols-3">
        <Breakdown
          title="Projects by status"
          options={STATUSES}
          counts={projects.byStatus}
          total={projects.total}
        />
        <Breakdown
          title="Tasks by status"
          options={TASK_STATUSES}
          counts={tasks.byStatus}
          total={tasks.total}
        />
        <Breakdown
          title="Tasks by priority"
          options={PRIORITIES}
          counts={tasks.byPriority}
          total={tasks.total}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TaskSummaryList
          title="Upcoming deadlines"
          tasks={upcoming}
          today={today}
          empty="Nothing due today or later."
        />
        <TaskSummaryList
          title="Recent tasks"
          tasks={recent}
          today={today}
          empty="No tasks yet. Add one to a project."
        />
      </div>
    </div>
  );
}
