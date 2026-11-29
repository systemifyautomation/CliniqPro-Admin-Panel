export default function ArrowIcon({ className = "", direction = "right" }) {
  const directionClass = direction === "left" ? " ui-arrow-left" : direction === "down" ? " ui-arrow-down" : "";
  return <svg className={`ui-arrow${directionClass}${className ? ` ${className}` : ""}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

export function ChevronIcon({ className = "", direction = "right" }) {
  const directionClass = direction === "down" ? " card-chevron-down" : direction === "left" ? " card-chevron-left" : "";
  return <svg className={`card-chevron${directionClass}${className ? ` ${className}` : ""}`} viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m7 4 6 6-6 6" /></svg>;
}
