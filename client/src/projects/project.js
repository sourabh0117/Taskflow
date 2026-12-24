export const STATUSES = [
  { value: 'planned', label: 'Planned' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
];

export const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'dueDate', label: 'Due date' },
];

export const DEFAULT_FILTERS = { search: '', status: '', sort: 'newest' };

/** Query string for the list endpoint; defaults are left out. */
export function buildListQuery({ search, status, sort }) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (status) params.set('status', status);
  if (sort !== DEFAULT_FILTERS.sort) params.set('sort', sort);
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Formats "YYYY-MM-DD" as that same calendar day in every timezone. */
export function formatDate(isoDay, locale) {
  // A date-only string is parsed as UTC, so it must be formatted as UTC too.
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(isoDay),
  );
}

export const emptyForm = { name: '', description: '', status: 'active', dueDate: '' };

export const toForm = ({ name, description, status, dueDate }) => ({
  name,
  description,
  status,
  dueDate: dueDate ?? '',
});

/** An empty date input means "no due date". */
export const toPayload = (form) => ({ ...form, dueDate: form.dueDate || null });
