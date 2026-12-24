import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.js';

/**
 * GETs a protected path and tracks loading and errors. A null path loads nothing.
 * `meta` is stored with the response, so it always describes the data on screen.
 */
export function useResource(path, meta) {
  const { request } = useAuth();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const key = path && `${version}:${path}`;

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();

    request(path, { signal: controller.signal })
      .then((data) => setResult({ key, meta, data }))
      .catch((error) => {
        // A cancelled request was replaced by a newer one.
        if (error.name !== 'AbortError') setResult({ key, meta, error });
      });

    return () => controller.abort();
  }, [request, path, key, meta]);

  return {
    // Derived, so there is no setState at the start of the effect.
    loading: Boolean(path) && result?.key !== key,
    data: result?.data,
    meta: result?.meta,
    error: result?.key === key ? result?.error : undefined,
    reload: () => setVersion((n) => n + 1),
    /** Updates the data on screen without waiting for a reload. */
    mutate: (change) => setResult((r) => (r?.data ? { ...r, data: change(r.data) } : r)),
  };
}
