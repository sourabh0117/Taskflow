import { useDebounced } from '../hooks/useDebounced.js';
import { useResource } from '../hooks/useResource.js';
import { buildListQuery } from './project.js';

/** Loads the project list for the given filters. */
export function useProjects({ search, status, sort }) {
  const debouncedSearch = useDebounced(search); // not one request per keystroke
  const query = buildListQuery({ search: debouncedSearch, status, sort });
  const filtered = Boolean(debouncedSearch.trim() || status);
  const { data, meta, ...rest } = useResource(`/projects${query}`, filtered);

  return { ...rest, projects: data?.projects, filtered: meta ?? false };
}
