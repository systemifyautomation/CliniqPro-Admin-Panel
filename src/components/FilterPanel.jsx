export default function FilterPanel({ entity, activeCount, children }) {
  return (
    <details className="prospect-control-panel">
      <summary><span>Filters</span><small>{activeCount ? `${activeCount} active` : `All ${entity}`}</small></summary>
      <section className="prospect-filters" aria-label={`Filter ${entity}`}>
        {children}
      </section>
    </details>
  );
}
