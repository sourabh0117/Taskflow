import { inputClass } from './styles.js';

/** A labelled dropdown. `all` adds a first option with an empty value. */
export default function Select({ id, label, value, onChange, all, options }) {
  return (
    <select id={id} aria-label={label} value={value} onChange={onChange} className={inputClass}>
      {all && <option value="">{all}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
