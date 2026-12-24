export const TASK_STATUSES = [
  { value: 'todo', label: 'To do' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
];

export const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export const TASK_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
];

export const DEFAULT_TASK_FILTERS = {
  search: '',
  project: '',
  status: '',
  priority: '',
  overdue: false,
  sort: 'newest',
};

/** The user's calendar date as "YYYY-MM-DD". toISOString() would give the UTC date instead. */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Unfinished and due before today. A task due today is not overdue. */
export const isOverdue = ({ dueDate, status }, today) =>
  Boolean(dueDate) && status !== 'done' && dueDate < today;

export function buildTaskQuery(filters, today) {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set('search', filters.search.trim());
  for (const name of ['project', 'status', 'priority']) {
    if (filters[name]) params.set(name, filters[name]);
  }
  if (filters.overdue) {
    params.set('overdue', 'true');
    params.set('today', today);
  }
  if (filters.sort !== DEFAULT_TASK_FILTERS.sort) params.set('sort', filters.sort);
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const emptyTaskForm = {
  project: '',
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  dueDate: '',
};

export const toTaskForm = (task) => ({
  project: task.project?.id ?? '',
  title: task.title,
  description: task.description,
  status: task.status,
  priority: task.priority,
  dueDate: task.dueDate ?? '',
});
