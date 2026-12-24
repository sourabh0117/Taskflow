import { useEffect, useState } from 'react';
import { NotifyContext } from './NotifyContext.js';

/** Lives in the layout, so a message survives navigating away from a saved form. */
export default function NotifyProvider({ children }) {
  const [toast, setToast] = useState(null); // { message }, a new object each time

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const [notify] = useState(() => (message) => setToast({ message }));

  return (
    <NotifyContext value={notify}>
      {children}
      {/* Always mounted, so screen readers announce changes. Never blocks clicks. */}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 flex justify-center">
        {toast && (
          <p className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white shadow-lg">
            {toast.message}
          </p>
        )}
      </div>
    </NotifyContext>
  );
}
