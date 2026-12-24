import { Link } from 'react-router';
import { primaryButton, secondaryButton } from '../components/styles.js';
import TaskList from '../components/TaskList.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useResource } from '../hooks/useResource.js';

export default function TasksPage() {
  useDocumentTitle('Tasks');
  const { data, error, reload } = useResource('/projects?sort=name');

  if (error) {
    return (
      <div role="alert" className="rounded-xl bg-red-50 p-6 text-center">
        <p className="text-sm text-red-700">Could not load tasks. {error.message}</p>
        <button type="button" onClick={reload} className={`mt-3 ${secondaryButton}`}>
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <p role="status" className="text-center text-sm text-slate-500">
        Loading tasks…
      </p>
    );
  }

  if (!data.projects.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
        <p className="font-medium text-slate-900">No tasks yet</p>
        <p className="mt-1 mb-4 text-sm text-slate-500">
          Tasks belong to a project. Create a project first.
        </p>
        <Link to="/projects/new" className={primaryButton}>
          New project
        </Link>
      </div>
    );
  }

  return <TaskList title="All tasks" heading="h1" projects={data.projects} />;
}
