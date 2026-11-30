export default function LoadingIndicator({ label = "Loading…", className = "" }) {
  return <div className={`loading-indicator ${className}`.trim()} role="status" aria-live="polite"><span className="loading-indicator-ring" aria-hidden="true" /><span>{label}</span></div>;
}
