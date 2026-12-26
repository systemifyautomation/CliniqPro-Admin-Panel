export default function SortingPanel({ entity, value, onChange, options }) {
  const selected = options.find((option) => option.value === value);
  return (
    <details className="prospect-control-panel">
      <summary><span>Sorting</span><small>{selected?.summary || selected?.label}</small></summary>
      <section className="prospect-sorting" aria-label={`Sort ${entity}`}>
        <label>Sort by
          <select value={value} onChange={(event) => onChange(event.target.value)}>
            {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select>
        </label>
      </section>
    </details>
  );
}
