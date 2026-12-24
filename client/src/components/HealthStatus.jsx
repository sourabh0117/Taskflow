import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

const STYLES = {
  loading: 'bg-slate-100 text-slate-600',
  ok: 'bg-emerald-50 text-emerald-700',
  error: 'bg-red-50 text-red-700',
};

export default function HealthStatus() {
  const [state, setState] = useState({ status: 'loading', message: 'Checking API…' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    apiRequest('/health', { signal: controller.signal })
      .then(() => setState({ status: 'ok', message: 'API and database are connected' }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        let { message } = error;
        if (error.status === 503) message = 'API is up, but the database is disconnected';
        // e.g. the dev proxy answers 502 when the API process is not running
        else if (error.status >= 500) message = 'API is not responding. Is the server running?';
        setState({ status: 'error', message });
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setState({ status: 'loading', message: 'Checking API…' });
    setAttempt((n) => n + 1);
  };

  return (
    <div className="mt-6">
      <p role="status" className={`rounded-lg px-4 py-3 text-sm ${STYLES[state.status]}`}>
        {state.message}
      </p>
      {state.status === 'error' && (
        <button
          type="button"
          onClick={retry}
          className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
        >
          Retry
        </button>
      )}
    </div>
  );
}
