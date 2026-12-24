import { Link } from 'react-router';
import { secondaryButton } from './styles.js';

/** For a single record that could not be loaded. */
export default function LoadError({ error, notFound, onRetry, backTo, backLabel }) {
  // 400 (malformed ID) and 404 will not improve on retry.
  const missing = error.status === 404 || error.status === 400;

  return (
    <div role="alert" className="rounded-xl bg-red-50 p-6 text-center">
      <p className="text-sm text-red-700">{missing ? notFound : error.message}</p>
      <div className="mt-3 flex justify-center gap-3">
        {!missing && (
          <button type="button" onClick={onRetry} className={secondaryButton}>
            Retry
          </button>
        )}
        <Link to={backTo} className={secondaryButton}>
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
