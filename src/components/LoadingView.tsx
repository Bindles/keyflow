export function LoadingView({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="view-fallback" role="status" aria-live="polite">
      <span className="view-fallback-dot" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
