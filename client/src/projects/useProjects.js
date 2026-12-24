import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.js';
import { buildListQuery } from './project.js';

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/** Loads the project list for the given filters. */
export function useProjects({ search, status, sort }) {
  const { request } = useAuth();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);

  const debouncedSearch = useDebounced(search, 300); // not one request per keystroke
  const query = buildListQuery({ search: debouncedSearch, status, sort });
  const key = `${version}:${query}`;
  const filtered = Boolean(debouncedSearch.trim() || status);

  useEffect(() => {
    const controller = new AbortController();

    request(`/projects${query}`, { signal: controller.signal })
      .then(({ projects }) => setResult({ key, filtered, projects }))
      .catch((error) => {
        // A cancelled request was replaced by a newer one.
        if (error.name !== 'AbortError') setResult({ key, filtered, error });
      });

    return () => controller.abort();
  }, [request, query, key, filtered]);

  return {
    // Derived, so there is no setState at the start of the effect.
    loading: result?.key !== key,
    projects: result?.projects,
    error: result?.key === key ? result.error : undefined,
    filtered: result?.filtered ?? false,
    reload: () => setVersion((n) => n + 1),
  };
}
