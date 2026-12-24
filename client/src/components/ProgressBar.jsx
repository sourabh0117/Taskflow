/** A labelled bar showing `value` out of `max`. */
export default function ProgressBar({ label, name, value, max, color = 'bg-slate-900', text }) {
  const percent = max ? Math.floor((value / max) * 100) : 0;
  const detail = text ?? `${value} of ${max}`;

  return (
    <div>
      <div className="flex justify-between gap-3 text-xs text-slate-600">
        <span>{label}</span>
        <span>{detail}</span>
      </div>
      <div
        role="progressbar"
        aria-label={name ?? label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={detail}
        className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200"
      >
        <div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
